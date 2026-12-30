/**
 * Penandatangan pengisi form/dokumen (permintaan pengguna 2026-12-30).
 *
 * Setiap form/dokumen memiliki kolom penandatangan pengisi: nama, unit,
 * dan tanda tangan pengisi.
 * - Akun yang masuk: nama + unit terisi otomatis dari akunnya.
 * - Tamu (tanpa login): nama + unit diketik sendiri.
 * - Unit HSE (akun fabian & hse) boleh menyimpan dulu dan tanda tangan
 *   menyusul saat dokumen diedit lagi.
 * - Akun lain dan tamu wajib tanda tangan sebelum simpan/kirim.
 *
 * Dokumen yang penandatangannya mengikuti contoh unggahan pengguna
 * (mis. penandatangan PCRA Kontraktor/HSE/FMS-User/Security, blok
 * tanda tangan insiden, penandatangan izin kerja) susunannya tidak
 * diubah; kolom pengisi ini melengkapi, bukan menggantikan, susunan
 * contoh tersebut.
 */
import type { PengisiSigner, SessionUser } from '../types/hse';

/** Unit tampil singkat per akun masuk (bukan department panjang). */
const UNIT_BY_USERNAME: Record<string, string> = {
  fabian: 'Unit HSE',
  hse: 'Unit HSE',
  fmsga: 'FMSGA',
  hc: 'Human Capital',
  qr: 'QR',
  ppi: 'PPI',
  security: 'Security',
  pestcontrol: 'Pest Control',
  cleaning: 'Cleaning',
};

export function isGuestUser(user: SessionUser | null | undefined): boolean {
  return !user || user.accessRole === 'tamu' || user.username === 'tamu';
}

/** Unit HSE = akun fabian & hse (boleh simpan dulu, tanda tangan nanti). */
export function isHseAccount(user: SessionUser | null | undefined): boolean {
  return user?.accessRole === 'fabian' || user?.accessRole === 'hse';
}

export function unitLabelForUser(user: SessionUser): string {
  if (isGuestUser(user)) return '';
  return (
    UNIT_BY_USERNAME[user.username ?? ''] ??
    user.unit ??
    user.department ??
    ''
  );
}

/**
 * Nilai awal kolom pengisi untuk form baru / form edit.
 * - Ada data tersimpan: pakai apa adanya (nama/unit/ttd lama tidak
 *   ditimpa akun yang sedang mengedit).
 * - Belum ada + akun masuk: nama & unit otomatis dari akun.
 * - Belum ada + tamu: kosong, diketik sendiri.
 */
export function initialPengisiSigner(
  user: SessionUser,
  existing?: PengisiSigner | null
): PengisiSigner {
  if (existing && (existing.name?.trim() || existing.signatureDataUrl)) {
    return { ...existing };
  }
  if (isGuestUser(user)) {
    return { name: '', unit: '', username: 'tamu' };
  }
  return {
    name: user.name,
    unit: unitLabelForUser(user),
    username: user.username,
  };
}

/**
 * Validasi sebelum simpan/kirim. Mengembalikan pesan galat Bahasa
 * Indonesia, atau null bila boleh disimpan.
 * Nama & unit selalu wajib; tanda tangan wajib kecuali akun Unit HSE
 * (boleh simpan dulu, tanda tangan menyusul lewat edit).
 */
export function validatePengisiSigner(
  value: PengisiSigner | null | undefined,
  user: SessionUser
): string | null {
  if (!value?.name?.trim()) {
    return isGuestUser(user)
      ? 'Nama pengisi wajib diisi pada kolom Penandatangan Pengisi.'
      : 'Nama pengisi wajib terisi pada kolom Penandatangan Pengisi.';
  }
  if (!value.unit?.trim()) {
    return 'Unit pengisi wajib diisi pada kolom Penandatangan Pengisi.';
  }
  if (!value.signatureDataUrl && !isHseAccount(user)) {
    return 'Tanda tangan pengisi wajib diisi sebelum simpan/kirim pada kolom Penandatangan Pengisi.';
  }
  return null;
}

/** Salinan bersih untuk disimpan bersama record (trim + cap waktu ttd). */
export function normalizePengisiSigner(
  value: PengisiSigner,
  user: SessionUser
): PengisiSigner {
  return {
    name: value.name.trim(),
    unit: value.unit.trim(),
    ...(value.signatureDataUrl
      ? {
          signatureDataUrl: value.signatureDataUrl,
          signedAt: value.signedAt ?? new Date().toISOString(),
        }
      : {}),
    username: value.username ?? user.username,
  };
}
