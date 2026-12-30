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
    scopeLabel: 'Lihat semua kecuali Monitoring MCU & Jadwal Pelatihan, tidak input/edit; tanda tangan verifikasi antrean + persetujuan tahap FMS izin kerja boleh',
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
      'Lihat semua + ekspor termasuk Monitoring MCU & Jadwal Pelatihan (hanya lihat); catatan Komite K3, pelatihan & simulasi bencana; verifikasi Komite K3 tahap HC',
  },
  {
    username: 'qr',
    accessRole: 'qr',
    name: 'QR',
    department: 'Quality & Risk (QR) Mayapada Hospital Kuningan',
    employeeCode: 'MHKN-QR-001',
    role: 'VERIFIKATOR',
    unit: 'QR',
    scopeLabel: 'Lihat semua kecuali Monitoring MCU & Jadwal Pelatihan; input/edit hanya Insiden Tertusuk Jarum + catatan',
  },
  {
    username: 'ppi',
    accessRole: 'ppi',
    name: 'PPI',
    department: 'Pencegahan & Pengendalian Infeksi (PPI) Mayapada Hospital Kuningan',
    employeeCode: 'MHKN-PPI-001',
    role: 'VERIFIKATOR',
    unit: 'PPI',
    scopeLabel: 'Lihat semua kecuali Monitoring MCU & Jadwal Pelatihan; input/edit hanya Insiden Tertusuk Jarum + catatan',
  },
  {
    username: 'security',
    accessRole: 'security',
    name: 'Security',
    department: 'Security Mayapada Hospital Kuningan',
    employeeCode: 'MHKN-SEC-001',
    role: 'USER',
    scopeLabel: 'Semua checklist (lihat hasil + mengisi) + Izin Kerja (lihat pengajuan, input, Mengetahui Security bertanda tangan); tanpa Monitoring MCU & Jadwal Pelatihan',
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

/**
 * Normalisasi username: huruf besar/kecil, spasi, tanda hubung,
 * garis bawah, dan titik diabaikan, sehingga varian wajar seperti
 * "Pest Control", "pest-control", atau "PESTCONTROL" semuanya
 * masuk ke akun pestcontrol yang sama (akar sebab laporan
 * 2026-12-28: akun Pest Control tidak bisa login).
 */
export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase().replace(/[\s._-]+/g, '');
}

const USERNAME_ALIASES: Record<string, string> = {
  pest: 'pestcontrol',
  humancapital: 'hc',
  kadept: 'fmsga',
  unit_hse: 'hse',
  unithse: 'hse',
};

export function accountByUsername(username: string): AccountDef | null {
  const key = normalizeUsername(username);
  const canonical = USERNAME_ALIASES[key] ?? key;
  return ACCOUNTS.find((a) => a.username === canonical) ?? null;
}

export function isFullAccess(role: AccessRole | null | undefined): boolean {
  return role === 'fabian' || role === 'hse';
}

export function canManageAccounts(role: AccessRole | null | undefined): boolean {
  return isFullAccess(role);
}

/**
 * Monitoring MCU (data kesehatan karyawan) hanya boleh dilihat
 * HSE (Fabian & Unit HSE) dan HC. HC hanya melihat + ekspor;
 * input/edit/hapus hanya Fabian/Unit HSE. Peran lain termasuk
 * Kadept FMSGA, QR, PPI, Security, Pest Control, Cleaning, dan
 * tamu tidak melihat menu, tombol, maupun datanya.
 */
export function canViewMonitoringMcu(
  role: AccessRole | null | undefined
): boolean {
  return role === 'fabian' || role === 'hse' || role === 'hc';
}

export function isMonitoringMcuRecordData(
  rec: Partial<HseRecord>
): boolean {
  return (
    rec.monitoringMcuData != null || rec.subCategory === 'Monitoring MCU'
  );
}

/**
 * Jadwal Pelatihan Setahun hanya boleh dilihat HSE (Fabian &
 * Unit HSE) dan HC. HC hanya melihat (+ ekspor); mengatur
 * jadwal (input/edit/hapus) hanya Fabian/Unit HSE. Peran lain
 * termasuk Kadept FMSGA, QR, PPI, Security, Pest Control,
 * Cleaning, dan tamu tidak melihat bagian, tombol, pengingat,
 * maupun datanya.
 */
export function canViewJadwalPelatihan(
  role: AccessRole | null | undefined
): boolean {
  return role === 'fabian' || role === 'hse' || role === 'hc';
}

export function isJadwalPelatihanRecordData(
  rec: Partial<HseRecord>
): boolean {
  return (
    rec.jadwalPelatihanData != null ||
    rec.subCategory === 'Jadwal Pelatihan Setahun'
  );
}

/** Data MCU lama (agregat staf) juga data kesehatan: sama-sama dibatasi. */
export function isMcuHealthRecord(rec: Partial<HseRecord>): boolean {
  return (
    isMonitoringMcuRecordData(rec) ||
    rec.subCategory === 'Monitoring Pemeriksaan Kesehatan Staff' ||
    rec.subCategory === 'Monitoring Pemeriksaan Kesehatan Staf'
  );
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
  const account = accountByUsername(username);
  return sha256Hex(`mhkn-hse::${account?.username ?? normalizeUsername(username)}::${password}`);
}

/** Hash kata sandi awal semua akun (keputusan pengguna, sama di awal). */
const INITIAL_PASSWORD = '12345';

export function loadStoredPasswordHashes(): StoredPasswordHash[] {
  try {
    const raw = window.localStorage.getItem(PASSWORD_HASHES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is StoredPasswordHash =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as StoredPasswordHash).username === 'string' &&
          typeof (item as StoredPasswordHash).hash === 'string'
      )
      .map((item) => ({
        ...item,
        // Username tersimpan varian lama ("Pest Control") dipetakan
        // ke username resmi akunnya agar hash-nya tetap terbaca.
        username: accountByUsername(item.username)?.username ?? item.username,
      }));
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
  for (const rawItem of [...loadStoredPasswordHashes(), ...incoming]) {
    const account = accountByUsername(rawItem.username);
    if (!account) continue;
    const item = { ...rawItem, username: account.username };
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
  // Spasi tak sengaja di awal/akhir (keyboard HP) tidak menggagalkan login.
  const cleanPassword = password.trim();
  if (!account || !cleanPassword) return null;
  const expected = await expectedHashFor(account.username);
  // Hash lama mungkin dihitung dari varian username yang diketik
  // ("Pest Control"); terima hash dari semua varian wajar akun ini.
  const variants = Array.from(
    new Set([
      account.username,
      account.name,
      account.name.toLowerCase(),
      username.trim(),
      username.trim().toLowerCase(),
    ])
  );
  for (const variant of variants) {
    const candidate = await sha256Hex(
      `mhkn-hse::${variant.trim().toLowerCase()}::${cleanPassword}`
    );
    if (candidate === expected) return account;
  }
  const canonical = await hashPassword(account.username, cleanPassword);
  return canonical === expected ? account : null;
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
  const account = accountByUsername(username);
  return loadStoredPasswordHashes().some((h) => h.username === (account?.username ?? username));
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
  // Pengujian MCFA bukan checklist (keputusan 2026-12-29): tidak
  // masuk ruang lingkup checklist Security / barcode tamu.
  if (rec.mcfaPengujianData != null || rec.subCategory === 'Pengujian MCFA') return false;
  if (isMcuHealthRecord(rec)) return false;
  if (isJadwalPelatihanRecordData(rec)) return false;
  // Jadwal Pengujian bukan checklist: tidak masuk ruang
  // lingkup checklist Security / barcode tamu, dan mutasinya
  // hanya Unit HSE.
  if (
    rec.jadwalPengujianData != null ||
    rec.subCategory === 'Jadwal Pengujian MCFA' ||
    rec.subCategory === 'Jadwal Pengujian Hydrant' ||
    rec.subCategory === 'Jadwal Pengujian Siamese'
  ) {
    return false;
  }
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
  // Jadwal Pelatihan: HC hanya melihat, tanpa catatan/edit.
  if (isJadwalPelatihanRecordData(rec)) return false;
  // Jadwal Pengujian: HC hanya melihat, tanpa catatan/edit.
  if (rec.jadwalPengujianData != null) return false;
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
  // Monitoring MCU dan Jadwal Pelatihan Setahun tidak dikirim ke
  // perangkat peran selain Fabian/Unit HSE/HC, termasuk peran
  // lihat-semua FMSGA/QR/PPI.
  const scopedData =
    canViewMonitoringMcu(role) && canViewJadwalPelatihan(role)
      ? data
      : {
          ...data,
          records: data.records.filter(
            (r) =>
              (canViewMonitoringMcu(role) || !isMcuHealthRecord(r)) &&
              (canViewJadwalPelatihan(role) || !isJadwalPelatihanRecordData(r))
          ),
        };
  if (!role || isFullAccess(role) || role === 'fmsga' || role === 'hc' || role === 'qr' || role === 'ppi') {
    return scopedData;
  }
  data = scopedData;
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
      records: data.records.filter((r) => isChecklistRecord(r) || isWorkPermitRecord(r)),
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
/* Penyaring tombol & isian per peran (lapisan tampilan)                */
/* ------------------------------------------------------------------ */

/**
 * Koreksi 2026-12-28 malam: penyaring lama memakai kata "lihat /
 * detail / buka" sebagai izin mutlak, sehingga tombol seperti
 * "Lihat & Edit" lolos untuk HC/QR, dan kartu tahap alur insiden
 * (yang berupa <button> berisi kata "verifikasi/investigasi")
 * ikut disembunyikan sehingga alurnya terpotong. Sekarang:
 * - kartu alur ditandai data-keep-for-role dan tidak pernah disaring;
 * - kata kerja ubah data selalu menyembunyikan tombol, kecuali
 *   pengecualian ruang lingkup peran yang tegas di bawah;
 * - konteks baris/kartu/dialog tombol ikut dinilai (mis. tombol Edit
 *   pada baris Tertusuk Jarum boleh untuk QR/PPI, pada baris insiden
 *   umum tidak);
 * - isian formulir (input/select/textarea) peran lihat-saja
 *   dinonaktifkan, kecuali pencarian/filter/ekspor dan catatan
 *   yang memang haknya.
 * Penegakan datanya tetap di jalur API (localHseApi.authorizeMutation).
 */

const MUTATION_WORDS =
  /(^|\b)(tambah|input|buat baru|lapor|edit|ubah|hapus|unggah|upload|import|impor|koreksi|verifikasi|setujui|tolak|paraf|tanda tangan|tanda tangani|tandatangani|menandatangani|simpan|menyimpan|mengedit|menghapus|menambah|mengirim|mengajukan|memverifikasi|menyetujui|menolak|mengunggah|mengubah|mengisi|melaporkan|reset|atur ulang|kirim|ajukan|catat|rekam|mulai|perpanjang|persetujuan|approve|reject|delete|save|submit|create|isi formulir|isi checklist|isi ceklis|tambah data|input data)(\b|$)/;
const DONE_WORDS = /(^|\b)(selesai|diambil|dikembalikan)(\b|$)/;
const EXPORT_WORDS = /(export|ekspor|unduh|download|cetak|print|pratinjau|preview)/;

function isMutationText(text: string): boolean {
  return MUTATION_WORDS.test(text) || DONE_WORDS.test(text);
}

export interface RoleUiContext {
  role: AccessRole;
  view: WorkspaceView;
  guestTarget?: GuestTarget;
}

function moduleIdOf(view: WorkspaceView): ModuleId | null {
  return view.kind === 'module' ? view.moduleId : null;
}

const HC_NOTE_MODULES: ModuleId[] = [
  'k3_laporan_p2k3',
  'pelatihan',
  'k3_kedaruratan_bencana',
  'k3_proteksi_kebakaran',
];

/**
 * Apakah tombol ini disembunyikan untuk peran ini?
 * `text` = teks + aria-label + title tombol (huruf kecil).
 * `contextText` = teks baris/kartu/dialog terdekat (huruf kecil).
 */
export function shouldHideButtonForRole(
  ctx: RoleUiContext,
  text: string,
  contextText: string
): boolean {
  const { role, view, guestTarget } = ctx;
  if (isFullAccess(role)) return false;
  // Monitoring MCU hanya HSE & HC: menu/tombolnya disembunyikan
  // untuk semua peran lain, apa pun teks tombolnya.
  if (
    !canViewMonitoringMcu(role) &&
    /monitoring mcu|monitoring pemeriksaan kesehatan/.test(text)
  ) {
    return true;
  }
  // Jadwal Pelatihan Setahun hanya HSE & HC: menu/tombol/
  // pengingatnya disembunyikan untuk semua peran lain.
  if (
    !canViewJadwalPelatihan(role) &&
    /jadwal pelatihan|pengingat jadwal pelatihan/.test(text)
  ) {
    return true;
  }
  const moduleId = moduleIdOf(view);
  // Kartu navigasi berdeskripsi panjang bukan tombol aksi, walau
  // deskripsinya menyebut kata kerja ubah data.
  const mutation =
    isMutationText(text) &&
    (text.length <= 90 ||
      /^(tambah|input|edit|hapus|unggah|simpan|verifikasi|setujui|tolak|lapor|ajukan|buat)/.test(text));
  const tertusukContext =
    /tertusuk jarum|cek darah|monitoring darah|pemeriksaan darah/.test(text) ||
    /tertusuk jarum/.test(contextText);

  if (role === 'fmsga') {
    // Kadept: lihat semua, tanpa input/edit. Pengecualian wajib
    // (temuan uji interaksi 2026-12-29): tanda tangan verifikasi
    // Antrean Verifikator — membuka isi dokumen, menandatangani,
    // menyetujui/menolak dokumen yang ditujukan kepadanya (termasuk
    // rantai checklist Security -> Unit Head -> Kadept). Komponen
    // antrean membatasi tombol tanda tangan hanya pada dokumen
    // tujuan Kadept; di sini tombolnya tidak boleh disembunyikan.
    if (view.kind === 'verifikator') {
      if (
        /buka & tanda tangani|lihat isi dokumen|tandatangani dokumen|tolak dengan catatan/.test(
          text
        )
      ) {
        return false;
      }
      if (/^(setujui|tolak)\b/.test(text) && !/hapus/.test(text)) return false;
      // Hapus antrean & kirim ulang notifikasi bukan hak Kadept.
      if (/hapus|kirim ulang notifikasi/.test(text)) return true;
    }
    // Persetujuan tahap FMS izin kerja (2026-12-29): akun fmsga
    // menyetujui/menolak bertanda tangan pada tahap FMS karena akun
    // FMS belum dibuat. Komponen izin kerja hanya menampilkan tombol
    // itu pada tahap FMS; input/edit isi izin tetap bukan haknya.
    if (
      moduleId === 'k3_keselamatan_kerja' &&
      /setujui.*\bfms\b|tolak.*\bfms\b|tanda tangani.*\bfms\b/.test(text) &&
      !/hapus|edit|tambah|input/.test(text)
    ) {
      return false;
    }
    // Pad tanda tangan persetujuan tahap FMS: tombol bidangnya
    // hanya berteks "Tanda Tangani"/"Ubah Tanda Tangan" dan tombol
    // modal pad-nya "Selesai" — keduanya kata mutasi sehingga
    // sempat tersembunyi dan tahap FMS tidak bisa ditandatangani
    // akun fmsga (temuan uji klik bundle live 2026-12-29).
    // Konteks dialog/panel persetujuan FMS yang membedakannya dari
    // tanda tangan formulir lain.
    if (
      moduleId === 'k3_keselamatan_kerja' &&
      /^(tanda tangani|ubah tanda tangan|selesai)$/.test(text) &&
      /\bfms\b/.test(contextText) &&
      /persetujuan|tanda tangan/.test(contextText)
    ) {
      return false;
    }
    return mutation;
  }

  if (role === 'hc') {
    if (/verifikasi (unit head|unit hse)/.test(text)) return true;
    if (!mutation) return false;
    // Ekspor selalu boleh.
    if (EXPORT_WORDS.test(text) && !/(edit|hapus|tambah|input|simpan|verifikasi|setujui)/.test(text)) {
      return false;
    }
    // Catatan Komite K3 / pelatihan / simulasi bencana.
    if (
      moduleId &&
      HC_NOTE_MODULES.includes(moduleId) &&
      /catatan/.test(text) &&
      !/(hapus|edit data|tambah data|input data)/.test(text)
    ) {
      return false;
    }
    // Verifikasi Komite K3 tahap HC (modul Komite K3 / antrean
    // verifikator berkonteks Komite K3) + verifikasi insiden tahap HC.
    if (
      /(verifikasi|setujui|tolak|paraf|catatan|tanda tangani)/.test(text) &&
      (moduleId === 'k3_laporan_p2k3' ||
        (view.kind === 'verifikator' && /komite k3|p2k3|laporan komite/.test(contextText)) ||
        (moduleId === 'k3_pelaporan_insiden' && /human capital|\bhc\b/.test(text)))
    ) {
      return false;
    }
    return true;
  }

  if (role === 'qr' || role === 'ppi') {
    if (/verifikasi (unit head|unit hse|human capital)/.test(text)) return true;
    if (!mutation) return false;
    if (EXPORT_WORDS.test(text) && !/(edit|hapus|tambah|input|simpan|verifikasi|setujui)/.test(text)) {
      return false;
    }
    // Hanya Insiden Tertusuk Jarum (termasuk monitoring cek darah
    // dan catatannya) di modul Pelaporan Insiden.
    if (
      moduleId === 'k3_pelaporan_insiden' &&
      tertusukContext &&
      !/(hapus|setujui|persetujuan)/.test(text)
    ) {
      return false;
    }
    if (view.kind === 'verifikator' && tertusukContext && /tanda tangani|verifikasi|catatan/.test(text)) {
      return false;
    }
    // Tombol membuka formulir insiden: formulirnya dikunci ke
    // Tertusuk Jarum untuk QR/PPI (IncidentFormModal).
    if (
      /(lapor|tambah|input|buat).*insiden/.test(text) &&
      !/(hapus|edit|verifikasi|setujui)/.test(text)
    ) {
      return false;
    }
    return true;
  }

  if (role === 'security') {
    // Checklist (lihat hasil + mengisi) + Izin Kerja (lihat
    // pengajuan, input, menyetujui bertanda tangan tahap Security;
    // 2026-12-29). Bagian lain tetap bukan haknya: peminjaman,
    // data induk, ekspor/impor/reset/koreksi admin disembunyikan
    // (temuan uji interaksi 2026-12-29: Tambah APAR, Import, Export,
    // Reset, Koreksi Admin HSE masih terlihat).
    if (
      /peminjaman|inventaris apd|data inventaris|inventaris b3|bahan b3|tambah (apar|hydrant|kotak|unit|inventaris|bahan|data|tenant|eye wash|sumato|spill)|edit (tenant|inventaris)|hapus tenant|import|impor|export|ekspor|unduh|download|cetak|print|reset|atur ulang|koreksi|fsra|buku kerja|catat bagian|pelatihan|simulasi|mkkg|risk register|pengujian|berita acara|audit kepatuhan|pcra|konstruksi|komite k3|pelaporan insiden|hapus|label barcode|pengaturan|kelola penerima|tanda tangan export/.test(
        text
      )
    ) {
      return true;
    }
    // Di dalam izin kerja, persetujuan tahap Unit HSE/FMS bukan
    // hak Security (komponen juga tidak menampilkannya).
    if (/setujui.*(unit hse|\bfms\b)|tolak.*(unit hse|\bfms\b)/.test(text)) return true;
    return false;
  }

  if (role === 'pestcontrol') {
    // Hanya input/edit Pest Control; ekspor/impor/reset/koreksi dan
    // kelola data induk bukan haknya.
    return /export|ekspor|unduh|download|cetak|print|import|impor|reset|atur ulang|koreksi|hapus|tambah (inventaris|bahan|tenant|unit)|label barcode|pengaturan/.test(
      text
    );
  }

  if (role === 'cleaning') {
    // Hanya input Limbah Domestik & B3 + edit input sendiri; tanpa
    // daftar kiriman TPS, ekspor/impor, pengangkutan/manifest,
    // paraf/verifikasi, reset/koreksi, dan kelola data induk.
    if (
      /kiriman tps|daftar kiriman|export|ekspor|unduh|download|cetak|print|hapus|import|impor|pickup|tandai sudah diangkut|manifest|paraf|verifikasi|setujui|tolak|reset|atur ulang|koreksi|tambah (inventaris|bahan|tenant|unit)|edit (inventaris|tenant)|data inventaris|inventaris b3|bahan b3|label barcode|qr barcode|barcode tps|poster|pengaturan|qr scan|scan tps/.test(
        text
      )
    ) {
      return true;
    }
    return false;
  }

  if (role === 'tamu') {
    if (guestTarget === 'barcode') {
      // Barcode luar: hanya melihat checklist unit itu.
      return (
        mutation ||
        EXPORT_WORDS.test(text) ||
        /isi |ambil foto|pilih foto|label barcode|fsra|pelatihan penanggulangan|simulasi kebakaran|proteksi kebakaran aktif|proteksi kebakaran pasif|pemeriksaan uji|mkkg|kotak emergency|^ya$|^tidak$/.test(
          text
        )
      );
    }
    if (guestTarget === 'insiden') {
      // Hanya Lapor Insiden: tab statistik/korban dan semua aksi
      // ubah selain mengajukan laporan disembunyikan.
      if (/statistik|daftar korban|korban & kronologis/.test(text)) return true;
      if (EXPORT_WORDS.test(text)) return true;
      if (!mutation) return false;
      if (/(lapor|tambah.*insiden|input.*insiden|simpan|kirim|ajukan)/.test(text) &&
          !/(hapus|verifikasi|setujui|tolak|investigasi|tanda tangan|edit)/.test(text)) {
        return false;
      }
      return true;
    }
    if (guestTarget === 'peminjaman' || guestTarget === 'izin_kerja') {
      const ownPillar =
        guestTarget === 'peminjaman' ? /peminjaman apd/ : /izin kerja/;
      const otherPillars =
        /ronde fasilitas|inspeksi tenant|kotak p3k|inventaris apd|data inventaris/;
      // Tab bagian lain (termasuk Peminjaman APD saat masuk lewat
      // Ajukan Izin Kerja, dan sebaliknya) tidak ditampilkan.
      if (otherPillars.test(text)) return true;
      if (guestTarget === 'izin_kerja' && /peminjaman/.test(text)) return true;
      if (guestTarget === 'peminjaman' && /izin kerja/.test(text)) return true;
      if (EXPORT_WORDS.test(text)) return true;
      if (!mutation) return false;
      if (/(setujui|tolak|persetujuan|hapus|verifikasi|diambil|dikembalikan|selesai|perpanjang|edit|paraf|tanda tangan)/.test(text)) {
        return true;
      }
      if (EXPORT_WORDS.test(text)) return true;
      // Mengajukan bagian sendiri boleh.
      if (/(ajukan|tambah|input|simpan|kirim)/.test(text)) return false;
      return !ownPillar.test(text);
    }
    return mutation;
  }

  return false;
}

/**
 * Apakah isian formulir ini dinonaktifkan untuk peran ini?
 * `labelText` = placeholder + aria-label + label terdekat (huruf kecil).
 * `contextText` = teks dialog/kartu terdekat (huruf kecil).
 * Pencarian, filter, periode, dan pilihan ekspor selalu boleh agar
 * peran lihat-saja tetap bisa melihat & mengekspor.
 */
export function shouldDisableControlForRole(
  ctx: RoleUiContext,
  labelText: string,
  contextText: string
): boolean {
  const { role, view, guestTarget } = ctx;
  if (isFullAccess(role)) return false;
  const inFormContext = /\[dialog\]|\[sel-tabel\]/.test(contextText);
  // Pencarian, filter, periode, dan pilihan ekspor selalu boleh.
  if (
    /(cari|search|filter|periode|tahun|bulan|minggu|format ekspor|penandatangan|penerima ekspor)/.test(
      labelText
    ) &&
    !/(jumlah|nama|tanggal|hasil|nilai|keterangan|deskripsi)/.test(labelText) &&
    !inFormContext
  ) {
    return false;
  }
  if (
    !inFormContext &&
    /(status|jenis|kategori|tampilkan|urutan)/.test(labelText) &&
    !/(nama|tanggal|keterangan|deskripsi|hasil|nilai|jumlah|catatan)/.test(labelText)
  ) {
    return false;
  }
  const moduleId = moduleIdOf(view);
  const isNote = /catatan|evaluasi|rekomendasi|ringkasan/.test(labelText);

  if (role === 'fmsga') {
    // Pengecualian tanda tangan verifikasi antrean: nama
    // penandatangan + catatan penolakan boleh diisi Kadept.
    if (
      view.kind === 'verifikator' &&
      /penandatangan|catatan penolakan|tanda tangan/.test(labelText)
    ) {
      return false;
    }
    // Persetujuan tahap FMS izin kerja: tanda tangan + catatan
    // persetujuan/penolakan FMS boleh diisi akun fmsga.
    if (
      moduleId === 'k3_keselamatan_kerja' &&
      /tanda tangan|catatan.*\bfms\b|persetujuan fms/.test(labelText)
    ) {
      return false;
    }
    return true;
  }
  if (role === 'hc') {
    if (isNote && moduleId && HC_NOTE_MODULES.includes(moduleId)) return false;
    if (isNote && moduleId === 'k3_laporan_p2k3') return false;
    if (isNote && moduleId === 'k3_pelaporan_insiden' && /human capital|\bhc\b/.test(contextText)) {
      return false;
    }
    if (view.kind === 'verifikator' && isNote && /komite k3|p2k3/.test(contextText)) return false;
    return true;
  }
  if (role === 'qr' || role === 'ppi') {
    if (
      moduleId === 'k3_pelaporan_insiden' &&
      /tertusuk jarum|cek darah|monitoring darah/.test(contextText)
    ) {
      return false;
    }
    return true;
  }
  if (role === 'tamu' && guestTarget === 'barcode') return true;
  return false;
}

/** Kompatibilitas: filter lama tidak lagi dipakai App. */
export interface ButtonFilter {
  hide: RegExp[];
  allow: RegExp[];
}

export function buttonFilterForRole(
  role: AccessRole,
  _view: WorkspaceView,
  _guestTarget?: GuestTarget
): ButtonFilter | null {
  if (isFullAccess(role)) return null;
  return { hide: [], allow: [] };
}
