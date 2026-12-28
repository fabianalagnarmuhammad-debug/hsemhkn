import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ImagePlus,
  KeyRound,
  Plus,
  RotateCcw,
  Search,
  Shield,
  Trash2,
  UserCheck,
  Upload,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import type { SessionUser, UserRole, VerifikatorUnit } from '../types/hse';
import { MayapadaLogo } from './MayapadaLogo';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { TableShimmerSkeleton } from './SkeletonLoader';
import { UserAvatar } from './UserAvatar';
import { ExportRecipientManagement } from './ExportRecipientManagement';
import { ExportSignatoryManagement } from './ExportSignatoryManagement';
import { DataSourceSettings } from './DataSourceSettings';
import { removeLogoBackground } from '../utils/logoBackgroundRemoval';
import { apiFetch } from '../utils/toastBus';
import { exportLocalBackup, importLocalBackup } from '../utils/localBackup';
import { ACCOUNTS, passwordWasChanged } from '../utils/authAccess';

interface AdminUserManagementProps {
  token: string;
  currentUser: SessionUser;
  customLogoUrl?: string | null;
  onLogoUpdated: (newUrl: string | null) => void;
}

const VERIFIKATOR_UNITS: VerifikatorUnit[] = ['Human Capital', 'PPI', 'QR', 'FMSGA'];

export function AdminUserManagement({
  token,
  currentUser,
  customLogoUrl,
  onLogoUpdated,
}: AdminUserManagementProps) {
  const [users, setUsers] = useState<SessionUser[]>([]);
  const [deleteUserTarget, setDeleteUserTarget] = useState<SessionUser | null>(null);
  const [deletingUser, setDeletingUser] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'SEMUA' | UserRole>('SEMUA');

  // Create / Edit User Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<SessionUser | null>(null);
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('USER');
  const [formUnit, setFormUnit] = useState<VerifikatorUnit>('PPI');
  const [formDepartment, setFormDepartment] = useState('');
  const [formCode, setFormCode] = useState('');
  const [formAvatar, setFormAvatar] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Logo upload busy state
  const [logoSaving, setLogoSaving] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [passwordDrafts, setPasswordDrafts] = useState<Record<string, string>>({});
  const [passwordBusy, setPasswordBusy] = useState<string | null>(null);
  const [passwordVersion, setPasswordVersion] = useState(0);

  const handleChangeAccountPassword = async (username: string, reset: boolean) => {
    const newPassword = reset ? '12345' : (passwordDrafts[username] || '').trim();
    if (!reset && newPassword.length < 5) {
      setError('Kata sandi baru minimal 5 karakter.');
      return;
    }
    setPasswordBusy(username);
    setError(null);
    try {
      const res = await apiFetch('/api/admin/password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ username, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengganti kata sandi.');
      setPasswordDrafts((prev) => ({ ...prev, [username]: '' }));
      setPasswordVersion((v) => v + 1);
      setFeedback(
        reset
          ? `Kata sandi akun ${username} dikembalikan ke kata sandi awal.`
          : `Kata sandi akun ${username} berhasil diganti dan langsung berlaku.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengganti kata sandi.');
    } finally {
      setPasswordBusy(null);
    }
  };

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch('/api/admin/users', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memuat daftar pengguna.');
      setUsers(data.users ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gangguan jaringan.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'SEMUA' && u.role !== roleFilter) return false;
      if (!q) return true;
      return `${u.name} ${u.email} ${u.employeeCode} ${u.department} ${u.unit ?? ''} ${u.role}`
        .toLowerCase()
        .includes(q);
    });
  }, [users, search, roleFilter]);

  const stats = useMemo(() => {
    const total = users.length;
    const active = users.filter((u) => u.active).length;
    const admins = users.filter((u) => u.role === 'ADMIN').length;
    const staff = users.filter((u) => u.role === 'USER').length;
    const verifiers = users.filter((u) => u.role === 'VERIFIKATOR').length;
    return { total, active, admins, staff, verifiers };
  }, [users]);

  const openCreateModal = () => {
    setEditingUser(null);
    setFormName('');
    setFormEmail('');
    setFormPassword('');
    setFormRole('USER');
    setFormUnit('PPI');
    setFormDepartment('');
    setFormCode('');
    setFormAvatar('');
    setModalError(null);
    setModalOpen(true);
  };

  const openEditModal = (target: SessionUser) => {
    setEditingUser(target);
    setFormName(target.name);
    setFormEmail(target.email);
    setFormPassword('');
    setFormRole(target.role);
    setFormUnit(target.unit ?? 'PPI');
    setFormDepartment(target.department);
    setFormCode(target.employeeCode);
    setFormAvatar(target.avatarUrl ?? '');
    setModalError(null);
    setModalOpen(true);
  };

  const handleAvatarFile = (file: File | undefined) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setModalError('Foto profil harus berupa file PNG, JPG, atau WebP.');
      return;
    }
    if (file.size > 550_000) {
      setModalError('Ukuran foto profil maksimal 550 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFormAvatar(reader.result);
        setModalError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSaving(true);

    try {
      if (editingUser) {
        const res = await apiFetch(`/api/admin/users/${encodeURIComponent(editingUser.id)}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            name: formName.trim(),
            department: formDepartment.trim(),
            employeeCode: formCode.trim(),
            role: formRole,
            unit: formRole === 'VERIFIKATOR' ? formUnit : undefined,
            newPassword: formPassword || undefined,
            avatarUrl: formAvatar || undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal memperbarui akun.');
        setUsers((prev) => prev.map((u) => (u.id === data.user.id ? data.user : u)));
        setFeedback(`Akun ${data.user.name} berhasil diperbarui.`);
      } else {
        const res = await apiFetch('/api/admin/users', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            name: formName.trim(),
            email: formEmail.trim(),
            password: formPassword,
            role: formRole,
            unit: formRole === 'VERIFIKATOR' ? formUnit : undefined,
            department: formDepartment.trim(),
            employeeCode: formCode.trim(),
            avatarUrl: formAvatar || undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal membuat akun baru.');
        setUsers((prev) => [...prev, data.user]);
        setFeedback(`Akun ${data.user.role} (${data.user.email}) berhasil dibuat.`);
      }
      setModalOpen(false);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Gagal menyimpan akun.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (target: SessionUser) => {
    setFeedback(null);
    setError(null);
    try {
      const res = await apiFetch(`/api/admin/users/${encodeURIComponent(target.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ active: !target.active }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengubah status akun.');
      setUsers((prev) => prev.map((u) => (u.id === data.user.id ? data.user : u)));
      setFeedback(`Akun ${target.name} kini ${data.user.active ? 'Aktif' : 'Dinonaktifkan'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status akun.');
    }
  };

  const handleDeleteUser = async (target: SessionUser) => {
    setFeedback(null);
    setError(null);
    setDeletingUser(true);
    try {
      const res = await apiFetch(`/api/admin/users/${encodeURIComponent(target.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus akun.');
      setUsers((prev) => prev.filter((u) => u.id !== target.id));
      setFeedback(`Akun ${target.name} telah dihapus.`);
      setDeleteUserTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus akun.');
    } finally {
      setDeletingUser(false);
    }
  };

  const handleUploadHospitalLogo = (file: File | undefined) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Logo rumah sakit harus berupa file PNG, JPG, atau WebP.');
      return;
    }
    if (file.size > 900_000) {
      setError('Ukuran file logo maksimal 900 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      setLogoSaving(true);
      setError(null);
      try {
        const cleanedLogoUrl = await removeLogoBackground(reader.result);
        const res = await apiFetch('/api/settings/logo', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ logoUrl: cleanedLogoUrl }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal memperbarui logo.');
        onLogoUpdated(data.customLogoUrl);
        setFeedback('Logo resmi Mayapada Hospital Kuningan (MHKN) berhasil diperbarui di seluruh portal dan laporan.');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal mengunggah logo.');
      } finally {
        setLogoSaving(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleImportLocalBackup = async (file: File | undefined) => {
    if (!file) return;
    setBackupBusy(true);
    setError(null);
    try {
      await importLocalBackup(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memulihkan cadangan data lokal.');
    } finally {
      setBackupBusy(false);
    }
  };

  const handleResetLogo = async () => {
    setLogoSaving(true);
    setError(null);
    try {
      const res = await apiFetch('/api/settings/logo', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ logoUrl: null }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mereset logo.');
      onLogoUpdated(null);
      setFeedback('Logo dikembalikan ke lambang hijau-biru bawaan Mayapada Hospital Kuningan (MHKN).');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mereset logo.');
    } finally {
      setLogoSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-20 md:pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#00A651] dark:text-emerald-400">
            Laman Khusus Admin HSE · Pengendalian Hak Akses &amp; Akun
          </p>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1">
            Kontrol Pengguna
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Buat akun baru untuk User Lapangan &amp; Verifikator Unit, atur status aktif/nonaktif, atau reset kata sandi.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="min-h-[42px] px-4 rounded-xl bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Buat Akun User / Verifikator</span>
        </button>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#00A651] shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-[#EFF6FC] dark:bg-sky-950/40 border border-[#B8D4EE] dark:border-sky-800 text-xs font-medium text-[#003B73] dark:text-sky-200">
          {error}
        </div>
      )}


      {/* Akun login resmi & kata sandi (hanya Fabian & Unit HSE) */}
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div>
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Akun Login &amp; Kata Sandi
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
            Sembilan akun resmi di bawah ini yang dapat masuk. Kata sandi awal semua akun sama;
            ganti kata sandi tiap akun di sini. Kata sandi tidak ditampilkan di aplikasi dan
            perubahan langsung berlaku (ikut tersinkron ke spreadsheet bila saklar Pengaturan
            pada posisi Sheets).
          </p>
        </div>
        <div className="space-y-2" key={passwordVersion}>
          {ACCOUNTS.map((account) => (
            <div
              key={account.username}
              className="flex flex-col lg:flex-row lg:items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-3"
            >
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  {account.name}{' '}
                  <span className="font-mono font-semibold text-[#0054A6] dark:text-sky-400">
                    @{account.username}
                  </span>
                  {passwordWasChanged(account.username) ? (
                    <span className="ml-2 text-[10px] font-semibold text-[#008742] dark:text-emerald-400">
                      kata sandi sudah diganti
                    </span>
                  ) : (
                    <span className="ml-2 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                      masih kata sandi awal
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {account.scopeLabel}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  type="password"
                  autoComplete="new-password"
                  value={passwordDrafts[account.username] || ''}
                  onChange={(e) =>
                    setPasswordDrafts((prev) => ({
                      ...prev,
                      [account.username]: e.target.value,
                    }))
                  }
                  placeholder="Kata sandi baru"
                  aria-label={`Kata sandi baru akun ${account.username}`}
                  className="h-10 w-40 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 text-xs text-slate-900 dark:text-white outline-none focus:border-[#0054A6]"
                />
                <button
                  type="button"
                  disabled={passwordBusy === account.username}
                  onClick={() => void handleChangeAccountPassword(account.username, false)}
                  className="min-h-[40px] px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Ganti
                </button>
                <button
                  type="button"
                  disabled={passwordBusy === account.username}
                  onClick={() => void handleChangeAccountPassword(account.username, true)}
                  className="min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-600 disabled:opacity-60 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  Reset ke Awal
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Akun Terdaftar</p>
          <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">{stats.total}</p>
          <p className="text-[11px] text-[#00A651] dark:text-emerald-400 mt-1">{stats.active} akun aktif</p>
        </div>
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Admin HSE</p>
          <p className="font-mono text-2xl font-bold text-[#0054A6] dark:text-sky-400 tabular-nums mt-1">{stats.admins}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Kontrol penuh &amp; manajemen akun</p>
        </div>
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">User Lapangan</p>
          <p className="font-mono text-2xl font-bold text-[#00A651] dark:text-emerald-400 tabular-nums mt-1">{stats.staff}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Pelaporan insiden &amp; checklist</p>
        </div>
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Verifikator Unit</p>
          <p className="font-mono text-2xl font-bold text-[#0054A6] dark:text-sky-400 tabular-nums mt-1">{stats.verifiers}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">HC · PPI · QR · FMSGA</p>
        </div>
      </div>

      {/* Directory Table */}
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, email, kode staf, atau unit..."
              aria-label="Cari akun pengguna"
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['SEMUA', 'ADMIN', 'USER', 'VERIFIKATOR'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  roleFilter === r
                    ? 'bg-[#0054A6] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {r === 'SEMUA' ? 'Semua Peran' : r}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <TableShimmerSkeleton rows={5} />
        ) : filteredUsers.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
            <Users className="w-6 h-6 mx-auto text-slate-400 mb-2" />
            Belum ada akun yang sesuai filter.
          </div>
        ) : (
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4">Profil Pengguna</th>
                  <th className="py-2.5 px-3">Peran &amp; Unit</th>
                  <th className="py-2.5 px-3">Departemen &amp; Kode</th>
                  <th className="py-2.5 px-3">Status Akses</th>
                  <th className="py-2.5 pl-3 text-right">Kontrol Admin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {filteredUsers.map((u) => {
                  const isSelf = u.id === currentUser.id;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 pr-4 max-w-[220px]">
                        <div className="flex items-center gap-3">
                          <UserAvatar name={u.name} avatarUrl={u.avatarUrl} size="md" />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-white truncate">
                              {u.name} {isSelf && <span className="text-[#00A651] dark:text-emerald-400">(Anda)</span>}
                            </p>
                            <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <p
                          className={`font-semibold ${
                            u.role === 'ADMIN'
                              ? 'text-[#0054A6] dark:text-sky-400'
                              : u.role === 'VERIFIKATOR'
                                ? 'text-[#0054A6] dark:text-sky-400'
                                : 'text-[#00A651] dark:text-emerald-400'
                          }`}
                        >
                          {u.role === 'VERIFIKATOR' ? `Verifikator · ${u.unit}` : u.role}
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="text-slate-800 dark:text-slate-200">{u.department}</p>
                        <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {u.employeeCode}
                        </p>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            u.active ? 'text-[#00A651] dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {u.active ? 'Aktif' : 'Nonaktif'}
                        </span>
                        {u.lastLoginAt && (
                          <p className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                            Login: {u.lastLoginAt.slice(0, 10)}
                          </p>
                        )}
                      </td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
                            <span>Edit</span>
                          </button>

                          {!isSelf && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleToggleActive(u)}
                                title={u.active ? 'Nonaktifkan akun' : 'Aktifkan akun'}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium inline-flex items-center gap-1 cursor-pointer"
                              >
                                {u.active ? (
                                  <>
                                    <UserMinus className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
                                    <span>Nonaktifkan</span>
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="w-3.5 h-3.5 text-[#00A651] dark:text-emerald-400" />
                                    <span>Aktifkan</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteUserTarget(u)}
                                aria-label={`Hapus akun ${u.name}`}
                                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-[#EFF6FC] dark:hover:bg-sky-950/40 text-slate-500 hover:text-[#0054A6] dark:hover:text-sky-300 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Kelola Penerima Antrean Verifikator (khusus Admin) */}
      <ExportRecipientManagement user={currentUser} />

      {/* Kelola Pilihan Penandatangan Export (khusus Admin) */}
      <ExportSignatoryManagement user={currentUser} />

      {/* Sumber Data Google Sheets + Drive (khusus Admin, Tahap 0) */}
      <DataSourceSettings user={currentUser} />

      {/* Institutional Logo Management Card */}
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <MayapadaLogo customLogoUrl={customLogoUrl} size="lg" subtitle="Logo Kop Laporan & Portal" />
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Logo Resmi Mayapada Hospital Kuningan (MHKN)
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 max-w-md">
              Tampil otomatis pada navigasi portal, setiap laporan yang diunggah, serta pratinjau export template/PDF.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label className="min-h-[40px] px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
            <ImagePlus className="w-4 h-4" />
            <span>{logoSaving ? 'Mengunggah...' : 'Unggah Logo Baru'}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              disabled={logoSaving}
              onChange={(e) => handleUploadHospitalLogo(e.target.files?.[0])}
            />
          </label>
          {customLogoUrl && (
            <button
              type="button"
              disabled={logoSaving}
              onClick={handleResetLogo}
              className="min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Bawaan</span>
            </button>
          )}
        </div>
      </div>

      {/* Local Data Backup Card */}
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-white">Cadangan Data Lokal</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 max-w-md">
            Unduh salinan data yang tersimpan di perangkat ini sebagai jaring pengaman sebelum berpindah perangkat atau membersihkan penyimpanan peramban.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={exportLocalBackup}
            className="min-h-[40px] px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#00457f] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Unduh cadangan data lokal</span>
          </button>
          <label className="min-h-[40px] px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
            <Upload className="w-4 h-4" />
            <span>{backupBusy ? 'Memulihkan...' : 'Pulihkan dari cadangan'}</span>
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              disabled={backupBusy}
              onChange={(e) => {
                void handleImportLocalBackup(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </div>

      {/* Create / Edit User Account Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto no-print"
          role="dialog"
          aria-modal="true"
          aria-label={editingUser ? `Edit Akun ${editingUser.name}` : 'Buat Akun Pengguna Baru'}
        >
          <div className="w-full max-w-lg bg-white dark:bg-[#111C2E] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-auto">
            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  {editingUser ? `Kelola Akun — ${editingUser.name}` : 'Buat Akun User / Verifikator Baru'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal akun"
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
              {modalError && (
                <p className="p-3 rounded-lg bg-[#EFF6FC] dark:bg-sky-950/40 border border-[#B8D4EE] dark:border-sky-800 text-xs font-medium text-[#003B73] dark:text-sky-200">
                  {modalError}
                </p>
              )}

              {/* Optional Avatar Preview & Picker */}
              <div className="flex items-center gap-4">
                <UserAvatar name={formName || 'Staf MHKN'} avatarUrl={formAvatar || undefined} size="lg" />
                <div>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                    <ImagePlus className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
                    <span>Pilih Foto Profil</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => handleAvatarFile(e.target.files?.[0])}
                    />
                  </label>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">PNG/JPG/WebP maks. 550 KB</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="usr-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nama Lengkap *
                  </label>
                  <input
                    id="usr-name"
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Ns. Rina Maharani, S.Kep"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="usr-code" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Kode Karyawan
                  </label>
                  <input
                    id="usr-code"
                    type="text"
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    placeholder="MHKN-IGD-042"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="usr-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Email Login *
                </label>
                <input
                  id="usr-email"
                  type="email"
                  required
                  disabled={Boolean(editingUser)}
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  placeholder="staf.unit@mayapadahospital.com"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-60 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="usr-role" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Peran Akses *
                  </label>
                  <select
                    id="usr-role"
                    value={formRole}
                    onChange={(e) => setFormRole(e.target.value as UserRole)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="USER">User / Staf Lapangan</option>
                    <option value="VERIFIKATOR">Verifikator Unit</option>
                    <option value="ADMIN">Admin HSE</option>
                  </select>
                </div>

                {formRole === 'VERIFIKATOR' ? (
                  <div>
                    <label htmlFor="usr-unit" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Unit Verifikator *
                    </label>
                    <select
                      id="usr-unit"
                      value={formUnit}
                      onChange={(e) => setFormUnit(e.target.value as VerifikatorUnit)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                    >
                      {VERIFIKATOR_UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label htmlFor="usr-dept" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Departemen / Unit Kerja
                    </label>
                    <input
                      id="usr-dept"
                      type="text"
                      value={formDepartment}
                      onChange={(e) => setFormDepartment(e.target.value)}
                      placeholder="Instalasi Gawat Darurat (IGD)"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                    />
                  </div>
                )}
              </div>

              {formRole === 'VERIFIKATOR' && (
                <div>
                  <label htmlFor="usr-dept-v" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Departemen / Jabatan
                  </label>
                  <input
                    id="usr-dept-v"
                    type="text"
                    value={formDepartment}
                    onChange={(e) => setFormDepartment(e.target.value)}
                    placeholder={`Komite ${formUnit} MHKN`}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
              )}

              <div>
                <label htmlFor="usr-pass" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {editingUser ? 'Reset Kata Sandi (Opsional, kosongkan jika tetap)' : 'Kata Sandi Awal (min. 6 karakter) *'}
                </label>
                <input
                  id="usr-pass"
                  type="password"
                  required={!editingUser}
                  minLength={editingUser ? 0 : 6}
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  placeholder={editingUser ? 'Kosongkan jika tidak mengubah kata sandi' : 'Kata sandi akun baru'}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[40px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[40px] px-5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Menyimpan...' : editingUser ? 'Simpan Perubahan' : 'Buat Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={deleteUserTarget !== null}
        itemName={deleteUserTarget ? `Akun ${deleteUserTarget.name}` : ''}
        itemDetail={deleteUserTarget ? deleteUserTarget.email : undefined}
        deleting={deletingUser}
        onCancel={() => setDeleteUserTarget(null)}
        onConfirm={() => {
          if (deleteUserTarget) void handleDeleteUser(deleteUserTarget);
        }}
      />
    </div>
  );
}
