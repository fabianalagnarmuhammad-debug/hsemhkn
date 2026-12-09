import { useState } from 'react';
import { CheckCircle2, ImagePlus, Save, X } from 'lucide-react';
import type { SessionUser } from '../types/hse';
import { apiFetch } from '../utils/toastBus';
import { UserAvatar } from './UserAvatar';

interface ProfileModalProps {
  open: boolean;
  token: string;
  user: SessionUser;
  onClose: () => void;
  onUpdated: (updatedUser: SessionUser) => void;
}

export function ProfileModal({ open, token, user, onClose, onUpdated }: ProfileModalProps) {
  const [name, setName] = useState(user.name);
  const [department, setDepartment] = useState(user.department);
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  if (!open) return null;

  const handlePhotoFile = (file: File | undefined) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Foto profil harus berupa PNG, JPG, atau WebP.');
      return;
    }
    if (file.size > 550_000) {
      setError('Ukuran foto profil maksimal 550 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarUrl(reader.result);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);
    setSaving(true);
    try {
      const res = await apiFetch('/api/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: name.trim(),
          department: department.trim(),
          avatarUrl: avatarUrl || null,
          currentPassword: newPassword ? currentPassword : undefined,
          newPassword: newPassword || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui profil.');
      onUpdated(data.user);
      setCurrentPassword('');
      setNewPassword('');
      setSavedMsg('Profil dan foto pengguna berhasil diperbarui.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Profil Pengguna"
    >
      <div className="w-full max-w-md ios-glass-modal overflow-hidden my-auto">
        <div className="px-6 py-4 bg-white/45 dark:bg-white/[0.04] border-b border-white/50 dark:border-white/10 flex items-center justify-between">
          <div>
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">Profil Pengguna</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {user.role === 'VERIFIKATOR' ? `Verifikator · ${user.unit}` : user.role === 'ADMIN' ? 'Admin HSE' : 'User Lapangan'} ·{' '}
              {user.employeeCode}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup profil pengguna"
            className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-[10px] hover:bg-white/60 dark:hover:bg-white/10 cursor-pointer ios-spring"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {savedMsg && (
            <div className="p-3 rounded-[12px] bg-emerald-50/90 dark:bg-emerald-950/45 border border-emerald-200/80 dark:border-emerald-800 text-xs font-medium text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#00A651] shrink-0" />
              <span>{savedMsg}</span>
            </div>
          )}

          {error && (
            <p className="p-3 rounded-[12px] bg-[#EFF6FC]/90 dark:bg-sky-950/45 border border-[#B8D4EE] dark:border-sky-800 text-xs font-medium text-[#003B73] dark:text-sky-200">
              {error}
            </p>
          )}

          <div className="ios-grouped-list p-3.5 flex items-center gap-4">
            <UserAvatar name={name || user.name} avatarUrl={avatarUrl || undefined} size="lg" />
            <div className="space-y-1.5 min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{user.email}</p>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-white/70 dark:border-white/15 bg-white/75 dark:bg-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/15 cursor-pointer ios-spring">
                <ImagePlus className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
                <span>Ganti Foto Profil</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => handlePhotoFile(e.target.files?.[0])}
                />
              </label>
            </div>
          </div>

          <div>
            <label htmlFor="prof-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Nama Lengkap
            </label>
            <input
              id="prof-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-10 px-3.5 ios-glass-input text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="prof-dept" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Departemen / Unit Kerja
            </label>
            <input
              id="prof-dept"
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full h-10 px-3.5 ios-glass-input text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="pt-3 border-t border-white/50 dark:border-white/10 space-y-3">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Ubah Kata Sandi (Opsional)</p>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Kata sandi saat ini"
              aria-label="Kata sandi saat ini"
              className="w-full h-10 px-3.5 ios-glass-input text-xs text-slate-900 dark:text-slate-100"
            />
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Kata sandi baru (min. 6 karakter)"
              aria-label="Kata sandi baru"
              className="w-full h-10 px-3.5 ios-glass-input text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Profil'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
