import { PenLine } from 'lucide-react';
import type { PengisiSigner, SessionUser } from '../types/hse';
import { isGuestUser, isHseAccount } from '../utils/pengisiSigner';
import { SignaturePadField } from './SignaturePad';

interface PengisiSignerFieldProps {
  user: SessionUser;
  value: PengisiSigner;
  onChange: (value: PengisiSigner) => void;
  /** Judul kolom; bawaan "Penandatangan Pengisi". */
  title?: string;
}

/**
 * Kolom penandatangan pengisi bersama untuk seluruh form/dokumen:
 * nama, unit, dan tanda tangan pengisi (permintaan pengguna
 * 2026-12-30). Nama + unit otomatis dari akun yang masuk (tidak dapat
 * diubah); tamu mengetik sendiri. Unit HSE boleh menyimpan dulu dan
 * tanda tangan menyusul; akun lain/tamu wajib tanda tangan sebelum
 * simpan/kirim (ditegakkan validatePengisiSigner di handler simpan).
 */
export function PengisiSignerField({
  user,
  value,
  onChange,
  title = 'Penandatangan Pengisi',
}: PengisiSignerFieldProps) {
  const guest = isGuestUser(user);
  const hse = isHseAccount(user);
  const inputCls =
    'w-full min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6] disabled:opacity-70 disabled:bg-slate-50 dark:disabled:bg-slate-800/60';
  const labelCls =
    'block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1';

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
      <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5">
        <PenLine className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
        {title}
      </h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>Nama Pengisi *</label>
          <input
            type="text"
            value={value.name}
            disabled={!guest && value.name.trim() !== ''}
            onChange={(e) => onChange({ ...value, name: e.target.value })}
            placeholder={guest ? 'Ketik nama Anda' : undefined}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>Unit Pengisi *</label>
          <input
            type="text"
            value={value.unit}
            disabled={!guest && value.unit.trim() !== ''}
            onChange={(e) => onChange({ ...value, unit: e.target.value })}
            placeholder={guest ? 'Ketik unit / perusahaan Anda' : undefined}
            className={inputCls}
          />
        </div>
      </div>
      <div>
        <label className={labelCls}>
          Tanda Tangan Pengisi{hse ? ' (boleh menyusul)' : ' *'}
        </label>
        <SignaturePadField
          value={value.signatureDataUrl}
          onChange={(dataUrl) =>
            onChange({
              ...value,
              signatureDataUrl: dataUrl,
              signedAt: dataUrl ? new Date().toISOString() : undefined,
            })
          }
          title={`Tanda Tangan Pengisi — ${value.name || title}`}
        />
        {hse && !value.signatureDataUrl && (
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Unit HSE boleh simpan dulu, tanda tangan menyusul saat dokumen
            diedit lagi.
          </p>
        )}
      </div>
    </div>
  );
}
