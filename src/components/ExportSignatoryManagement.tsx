import { useEffect, useState } from 'react';
import { FileSignature, Pencil, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import {
  EXPORT_SIGNATORY_OPTIONS_CHANGED_EVENT,
  loadExportSignatoryOptions,
  saveExportSignatoryOptions,
  type ExportSignatoryOption,
} from '../utils/exportSignatories';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import type { SessionUser } from '../types/hse';

interface ExportSignatoryManagementProps {
  user: SessionUser;
}

/**
 * Kelola Pilihan Penandatangan Export: daftar nama + jabatan yang
 * dapat dipilih sebagai penandatangan saat ekspor. Bagian ini berada
 * di Kontrol Pengguna dan khusus Admin — pengguna non-Admin tidak
 * dapat mengubah daftarnya, tetapi tetap dapat memilih penandatangan
 * dari daftar ini pada langkah ekspor. Susunan penandatangan resmi
 * tiap dokumen tetap menjadi bawaan dan tidak berubah oleh daftar ini.
 */
export function ExportSignatoryManagement({ user }: ExportSignatoryManagementProps) {
  const [options, setOptions] = useState<ExportSignatoryOption[]>([]);
  const [draft, setDraft] = useState<{ id?: string; name: string; title: string }>({
    name: '',
    title: '',
  });
  const [deleteTarget, setDeleteTarget] = useState<ExportSignatoryOption | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => setOptions(loadExportSignatoryOptions());
    refresh();
    window.addEventListener(EXPORT_SIGNATORY_OPTIONS_CHANGED_EVENT, refresh);
    return () =>
      window.removeEventListener(EXPORT_SIGNATORY_OPTIONS_CHANGED_EVENT, refresh);
  }, []);

  if (user.role !== 'ADMIN') {
    return (
      <section className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <FileSignature className="w-4 h-4 text-emerald-600 shrink-0" />
          Kelola Pilihan Penandatangan Export
        </h3>
        <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-1.5">
          <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
          Bagian ini khusus Admin HSE. Daftar pilihan penandatangan hanya dapat ditambah,
          diubah, atau dihapus oleh Admin di Kontrol Pengguna; pengguna lain tetap dapat
          memilih penandatangan dari daftar ini saat export.
        </p>
      </section>
    );
  }

  const saveOption = () => {
    const name = draft.name.trim();
    const title = draft.title.trim();
    if (!name || !title) {
      setError('Isi nama dan jabatan penandatangan terlebih dahulu.');
      return;
    }
    setError(null);
    const next = draft.id
      ? options.map((o) => (o.id === draft.id ? { ...o, name, title } : o))
      : [...options, { id: `penandatangan-${Date.now().toString(36)}`, name, title }];
    saveExportSignatoryOptions(next);
    setOptions(next);
    setDraft({ name: '', title: '' });
    setFeedback(
      draft.id
        ? `Pilihan penandatangan ${name} berhasil diperbarui.`
        : `Pilihan penandatangan ${name} berhasil ditambahkan.`
    );
  };

  const removeOption = (target: ExportSignatoryOption) => {
    const next = options.filter((o) => o.id !== target.id);
    saveExportSignatoryOptions(next);
    setOptions(next);
    if (draft.id === target.id) setDraft({ name: '', title: '' });
    setDeleteTarget(null);
    setFeedback(`Pilihan penandatangan ${target.name} berhasil dihapus dari daftar.`);
  };

  return (
    <section className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
      <div>
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <FileSignature className="w-4 h-4 text-emerald-600 shrink-0" />
          Kelola Pilihan Penandatangan Export
          <span className="inline-flex items-center rounded-full border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200">
            Khusus Admin
          </span>
        </h3>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Daftar nama dan jabatan yang dapat dipilih sebagai penandatangan saat export.
          Susunan penandatangan resmi tiap dokumen tetap menjadi bawaan; daftar ini hanya
          menyediakan pilihan penggantinya. Daftar tersimpan di perangkat/browser ini.
        </p>
      </div>

      {feedback && (
        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">{feedback}</p>
      )}
      {error && <p className="text-xs text-rose-700 dark:text-rose-300">{error}</p>}

      {options.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Belum ada pilihan penandatangan. Tambahkan nama dan jabatan di bawah ini; selama
          daftar kosong, export memakai penandatangan bawaan dokumen.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {options.map((o) => (
            <li
              key={o.id}
              className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-800 px-3 py-2"
            >
              <span className="min-w-0 text-xs text-slate-800 dark:text-slate-100">
                <span className="font-semibold">{o.name}</span> — {o.title}
              </span>
              <span className="flex gap-1 shrink-0">
                <button
                  type="button"
                  aria-label={`Ubah ${o.name}`}
                  onClick={() => {
                    setDraft({ id: o.id, name: o.name, title: o.title });
                    setError(null);
                    setFeedback(null);
                  }}
                  className="p-1.5 rounded-md text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Hapus ${o.name}`}
                  onClick={() => setDeleteTarget(o)}
                  className="p-1.5 rounded-md text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-950/50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          value={draft.name}
          onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
          placeholder="Nama penandatangan"
          aria-label="Nama penandatangan"
          className="flex-1 min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 text-xs"
        />
        <input
          value={draft.title}
          onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
          placeholder="Jabatan"
          aria-label="Jabatan penandatangan"
          className="flex-1 min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 text-xs"
        />
        <button
          type="button"
          onClick={saveOption}
          className="min-h-[38px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          {draft.id ? 'Simpan Perubahan' : 'Tambah Penandatangan'}
        </button>
        {draft.id && (
          <button
            type="button"
            onClick={() => setDraft({ name: '', title: '' })}
            className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            Batal Ubah
          </button>
        )}
      </div>

      <ConfirmDeleteModal
        open={deleteTarget !== null}
        itemName={deleteTarget ? `${deleteTarget.name} — ${deleteTarget.title}` : ''}
        itemDetail="pilihan penandatangan export"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) removeOption(deleteTarget);
        }}
      />
    </section>
  );
}
