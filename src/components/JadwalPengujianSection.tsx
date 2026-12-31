import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  BellRing,
  CalendarDays,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import type {
  HseRecord,
  JadwalPengujianJenis,
  JadwalPengujianPayload,
  SessionUser,
} from '../types/hse';
import { isFullAccess } from '../utils/authAccess';
import {
  clearFormDraftKey,
  loadFormDraft,
  saveFormDraft,
} from '../utils/employeeCoverage';
import {
  formatJadwalTanggalId,
  jakartaTodayIso,
  parseHariTanggalToIso,
  parseWaktuMulai,
} from '../utils/jadwalPelatihan';
import {
  JADWAL_PENGUJIAN_JUDUL,
  JADWAL_PENGUJIAN_SUBCATEGORY,
  isJadwalPengujianRecord,
  jadwalPengujianReminders,
  jadwalPengujianTahunOf,
} from '../utils/jadwalPengujian';
import { downloadJadwalTabelExcel } from '../utils/jadwalTabelExport';
import type { ThemeMode } from '../utils/theme';

interface JadwalPengujianSectionProps {
  jenis: JadwalPengujianJenis;
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateRecord: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord: (recordId: string) => Promise<void>;
}

const KETERANGAN_OPTIONS = ['Belum Selesai', 'Selesai', 'Belum Dilaksanakan', 'Reschedule'];

const NAMA_LABEL: Record<JadwalPengujianJenis, string> = {
  mcfa: 'Pengujian MCFA',
  hydrant: 'Pengujian Hydrant',
  siamese: 'Pengujian Siamese',
};

function emptyForm(
  jenis: JadwalPengujianJenis,
  yearFilter: string
): JadwalPengujianPayload {
  const today = jakartaTodayIso();
  return {
    jenis,
    nama: '',
    tanggal: '',
    jamMulai: '',
    tahun: yearFilter !== 'SEMUA' ? Number(yearFilter) : Number(today.slice(0, 4)),
    keterangan: 'Belum Selesai',
    hariTanggal: '',
    waktu: '',
    totalJamPengujian: '',
    totalPeserta: '',
    petugas: 'Tim HSE',
  };
}

function keteranganChipClass(keterangan?: string): string {
  if (keterangan === 'Selesai')
    return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200';
  if (keterangan === 'Reschedule')
    return 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200';
  return 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200';
}

/**
 * Tabel jadwal pengujian seperti tabel LIST TRAINING
 * (permintaan pengguna 2026-12-31), dipasang di atas daftar
 * hasil Pengujian MCFA, Pengujian Hydrant, dan Pengujian
 * Siamese. Judul diikuti tahun + dropdown tahun; kolom
 * No | Nama Pengujian | Hari/Tanggal | Waktu | Total Jam
 * Pengujian | Total Peserta | Pemateri/Petugas | Keterangan
 * chip Selesai/Belum Selesai. Di HP kartu per baris (pola
 * kartu Pelatihan), desktop tabel.
 *
 * Melihat mengikuti hak akses bagian pengujiannya; tambah/
 * edit/hapus hanya Unit HSE (Fabian & Unit HSE). Pengingat
 * H-7 s.d. H-1 tampil pada tabel ini. Tersambung spreadsheet
 * tab jadwal_pengujian sejak versi pertama.
 */
export function JadwalPengujianSection({
  jenis,
  user,
  theme,
  records,
  onCreateRecord,
  onUpdateRecord,
  onDeleteRecord,
}: JadwalPengujianSectionProps) {
  const isDark = theme === 'dark';
  const canEdit = isFullAccess(user.accessRole);
  const todayIso = jakartaTodayIso();
  const draftKey = `mhkn_hse_jadwal_pengujian_${jenis}_draft_v1`;
  const [yearFilter, setYearFilter] = useState<string>(todayIso.slice(0, 4));
  const [searchQuery, setSearchQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<HseRecord | null>(null);
  const [form, setForm] = useState<JadwalPengujianPayload>(() =>
    emptyForm(jenis, todayIso.slice(0, 4))
  );
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const jadwalRecords = useMemo(
    () =>
      records
        .filter((rec) => isJadwalPengujianRecord(rec, jenis))
        .sort(
          (a, b) =>
            jadwalPengujianTahunOf(a).localeCompare(jadwalPengujianTahunOf(b)) ||
            (a.jadwalPengujianData?.no ?? 9999) - (b.jadwalPengujianData?.no ?? 9999) ||
            (a.jadwalPengujianData?.tanggal || a.date).localeCompare(
              b.jadwalPengujianData?.tanggal || b.date
            )
        ),
    [records, jenis]
  );
  const reminders = useMemo(
    () => jadwalPengujianReminders(jadwalRecords, jenis, todayIso),
    [jadwalRecords, jenis, todayIso]
  );
  const years = useMemo(() => {
    const currentYear = Number(todayIso.slice(0, 4));
    const set = new Set<string>([
      String(currentYear),
      String(currentYear + 1),
      String(currentYear + 2),
      ...jadwalRecords.map(jadwalPengujianTahunOf).filter((y) => /^\d{4}$/.test(y)),
    ]);
    return Array.from(set).sort();
  }, [jadwalRecords, todayIso]);
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jadwalRecords.filter((rec) => {
      if (yearFilter !== 'SEMUA' && jadwalPengujianTahunOf(rec) !== yearFilter)
        return false;
      if (!q) return true;
      const d = rec.jadwalPengujianData;
      return [d?.nama, d?.hariTanggal, d?.petugas, d?.keterangan, rec.code]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [jadwalRecords, yearFilter, searchQuery]);

  useEffect(() => {
    if (formOpen && !editing) saveFormDraft(draftKey, form);
  }, [form, formOpen, editing, draftKey]);

  const openCreateModal = () => {
    if (!canEdit) return;
    setEditing(null);
    setForm(
      loadFormDraft<JadwalPengujianPayload>(draftKey) ?? emptyForm(jenis, yearFilter)
    );
    setFormError('');
    setFormOpen(true);
  };
  const openEditModal = (rec: HseRecord) => {
    if (!canEdit || !rec.jadwalPengujianData) return;
    setEditing(rec);
    setForm({
      ...emptyForm(jenis, yearFilter),
      ...rec.jadwalPengujianData,
      petugas: rec.jadwalPengujianData.petugas || 'Tim HSE',
      keterangan: rec.jadwalPengujianData.keterangan || 'Belum Selesai',
    });
    setFormError('');
    setFormOpen(true);
  };
  const exportTabel = () => {
    void downloadJadwalTabelExcel({
      title:
        yearFilter === 'SEMUA'
          ? JADWAL_PENGUJIAN_JUDUL[jenis]
          : `${JADWAL_PENGUJIAN_JUDUL[jenis]} ${yearFilter}`,
      filename: `list-pengujian-${jenis}-${yearFilter}.xlsx`,
      sheetName:
        yearFilter === 'SEMUA'
          ? `List Pengujian ${jenis.toUpperCase()}`
          : `List Pengujian ${jenis.toUpperCase()} ${yearFilter}`,
      headers: ['No', 'Nama Pengujian', 'Hari/Tanggal', 'Waktu', 'Total Jam Pengujian', 'Total Peserta', 'Pemateri/Petugas', 'Keterangan'],
      columnWidths: [6, 42, 20, 20, 14, 14, 20, 18],
      rows: filtered.map((rec, idx) => {
        const d = rec.jadwalPengujianData;
        return [
          String(d?.no ?? idx + 1),
          d?.nama ?? rec.title,
          d?.hariTanggal ?? '',
          d?.waktu ?? '',
          d?.totalJamPengujian ?? '',
          d?.totalPeserta ?? '',
          d?.petugas ?? '',
          d?.keterangan ?? '',
        ];
      }),
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    if (!form.nama.trim()) {
      setFormError('Nama Pengujian wajib diisi.');
      return;
    }
    setSubmitting(true);
    setFormError('');
    const tahun = Number(form.tahun) || Number(todayIso.slice(0, 4));
    const tanggal = parseHariTanggalToIso(form.hariTanggal || '', tahun);
    const sameYear = jadwalRecords.filter(
      (rec) => jadwalPengujianTahunOf(rec) === String(tahun)
    );
    const no =
      form.no ??
      editing?.jadwalPengujianData?.no ??
      sameYear.reduce((max, rec) => Math.max(max, rec.jadwalPengujianData?.no ?? 0), 0) + 1;
    const payload = {
      moduleId: 'k3_proteksi_kebakaran',
      subCategory: JADWAL_PENGUJIAN_SUBCATEGORY[jenis],
      title: form.nama.trim(),
      reportTitle: `Jadwal ${NAMA_LABEL[jenis]} — ${form.nama.trim()}`,
      location: '',
      date: tanggal || `${tahun}-01-01`,
      status: form.keterangan === 'Selesai' ? 'Selesai' : 'Dalam Proses',
      pic: form.petugas?.trim() || user.name,
      notes: form.keterangan || undefined,
      jadwalPengujianData: {
        jenis,
        nama: form.nama.trim(),
        tanggal,
        jamMulai: parseWaktuMulai(form.waktu || ''),
        tahun,
        keterangan: form.keterangan || 'Belum Selesai',
        no,
        hariTanggal: form.hariTanggal?.trim() || '',
        waktu: form.waktu?.trim() || '',
        totalJamPengujian: form.totalJamPengujian?.trim() || '',
        totalPeserta: form.totalPeserta?.trim() || '',
        petugas: form.petugas?.trim() || '',
      } satisfies JadwalPengujianPayload,
    };
    try {
      if (editing) await onUpdateRecord(editing.id, payload);
      else await onCreateRecord(payload);
      clearFormDraftKey(draftKey);
      setYearFilter(String(tahun));
      setFormOpen(false);
      setEditing(null);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal menyimpan jadwal pengujian.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !canEdit) return;
    setDeleting(true);
    try {
      await onDeleteRecord(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const inputClass =
    'mt-1 block w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 text-sm';

  return (
    <section
      className={`rounded-2xl border p-4 space-y-3 ${
        isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/80 shadow-xs'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <CalendarDays className="w-4 h-4 text-[#0054A6]" />
        <h3 className="text-sm font-bold mr-auto">
          {yearFilter === 'SEMUA'
            ? JADWAL_PENGUJIAN_JUDUL[jenis]
            : `${JADWAL_PENGUJIAN_JUDUL[jenis]} ${yearFilter}`}
        </h3>
        <label className="text-[11px] font-semibold">
          Tahun
          <select
            aria-label={`Filter tahun jadwal ${NAMA_LABEL[jenis]}`}
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="ml-2 min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2 text-sm"
          >
            <option value="SEMUA">Semua Tahun</option>
            {years.map((year) => (
              <option key={year} value={year}>{year}</option>
            ))}
          </select>
        </label>
        <label className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            aria-label={`Cari jadwal ${NAMA_LABEL[jenis]}`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama pengujian / petugas"
            className="min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent pl-8 pr-3 text-sm"
          />
        </label>
        <button type="button" onClick={exportTabel} className="min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
          <Download className="w-3.5 h-3.5" /> Export Tabel
        </button>
        {canEdit && (
          <button type="button" onClick={openCreateModal} className="min-h-[40px] px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <Plus className="w-4 h-4" /> Tambah Jadwal Pengujian
          </button>
        )}
      </div>

      {reminders.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40 p-3 space-y-1.5">
          <p className="text-xs font-bold text-amber-900 dark:text-amber-100 inline-flex items-center gap-1.5">
            <BellRing className="w-3.5 h-3.5" /> Pengingat {NAMA_LABEL[jenis]} (H-7 s.d. H-1)
          </p>
          {reminders.map(({ record, daysLeft }) => {
            const d = record.jadwalPengujianData;
            return (
              <p key={record.id} className="text-xs text-amber-900 dark:text-amber-100">
                <span className="font-bold">H-{daysLeft}</span> — {d?.nama ?? record.title},{' '}
                {d?.hariTanggal || formatJadwalTanggalId(d?.tanggal || record.date)}
                {d?.waktu ? `, ${d.waktu.replace(/\n/g, ' & ')}` : ''}.
              </p>
            );
          })}
        </div>
      )}

      {/* HP: kartu per baris, delapan kolom tampil utuh. */}
      <div className="space-y-2 md:hidden">
        {filtered.map((rec, idx) => {
          const d = rec.jadwalPengujianData;
          const label = 'text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400';
          const value = 'text-xs font-medium break-words';
          return (
            <div key={rec.id} className="rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-3 space-y-2.5">
              <div className="flex items-start gap-2">
                <span className="shrink-0 rounded-md bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[11px] font-bold tabular-nums">
                  {d?.no ?? idx + 1}
                </span>
                <p className="min-w-0 flex-1 text-xs font-bold leading-snug whitespace-pre-wrap break-words">
                  {d?.nama ?? rec.title}
                </p>
                <span className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${keteranganChipClass(d?.keterangan)}`}>
                  {d?.keterangan || 'Belum Selesai'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                <div className="min-w-0">
                  <p className={label}>Hari/Tanggal</p>
                  <p className={value}>{d?.hariTanggal || '-'}</p>
                </div>
                <div className="min-w-0">
                  <p className={label}>Waktu</p>
                  <p className={`${value} whitespace-pre-line`}>{d?.waktu || '-'}</p>
                </div>
                <div className="min-w-0">
                  <p className={label}>Total Jam Pengujian</p>
                  <p className={value}>{d?.totalJamPengujian || '-'}</p>
                </div>
                <div className="min-w-0">
                  <p className={label}>Total Peserta</p>
                  <p className={value}>{d?.totalPeserta || '-'}</p>
                </div>
                <div className="col-span-2 min-w-0">
                  <p className={label}>Pemateri/Petugas</p>
                  <p className={value}>{d?.petugas || '-'}</p>
                </div>
              </div>
              {canEdit && (
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => openEditModal(rec)} className="min-h-[40px] flex-1 px-2 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer">
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button type="button" onClick={() => setDeleteTarget(rec)} className="min-h-[40px] flex-1 px-2 rounded-md border border-rose-300 text-rose-600 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" /> Hapus
                  </button>
                </div>
              )}
            </div>
          );
        })}
        {filtered.length === 0 && (
          <p className="py-6 text-center text-xs text-slate-500">
            Belum ada jadwal {NAMA_LABEL[jenis].toLowerCase()} pada tahun ini.
            {canEdit ? ' Tekan Tambah Jadwal Pengujian untuk menambah.' : ''}
          </p>
        )}
      </div>

      <div className="overflow-x-auto hidden md:block">
        <table className="w-full text-xs min-w-[880px] border-collapse">
          <thead>
            <tr>
              {['No', 'Nama Pengujian', 'Hari/Tanggal', 'Waktu', 'Total Jam Pengujian', 'Total Peserta', 'Pemateri/Petugas', 'Keterangan'].map((head) => (
                <th key={head} className="border border-slate-200 dark:border-slate-700 px-2 py-2 text-center font-bold">
                  {head}
                </th>
              ))}
              {canEdit && (
                <th className="border border-slate-200 dark:border-slate-700 px-2 py-2 text-center font-bold">Aksi</th>
              )}
            </tr>
          </thead>
          <tbody>
            {filtered.map((rec, idx) => {
              const d = rec.jadwalPengujianData;
              const cell = 'border border-slate-200 dark:border-slate-700 px-2 py-2 text-center align-middle';
              return (
                <tr key={rec.id}>
                  <td className={cell}>{d?.no ?? idx + 1}</td>
                  <td className="border border-slate-200 dark:border-slate-700 px-2 py-2 text-left align-middle whitespace-pre-wrap">{d?.nama ?? rec.title}</td>
                  <td className={cell}>{d?.hariTanggal || '-'}</td>
                  <td className={`${cell} whitespace-pre-line`}>{d?.waktu || '-'}</td>
                  <td className={cell}>{d?.totalJamPengujian || '-'}</td>
                  <td className={cell}>{d?.totalPeserta || '-'}</td>
                  <td className={cell}>{d?.petugas || '-'}</td>
                  <td className={cell}>
                    <span className={`px-2 py-0.5 rounded-full font-bold whitespace-nowrap ${keteranganChipClass(d?.keterangan)}`}>
                      {d?.keterangan || 'Belum Selesai'}
                    </span>
                  </td>
                  {canEdit && (
                    <td className={`${cell} whitespace-nowrap`}>
                      <button type="button" onClick={() => openEditModal(rec)} className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 font-semibold inline-flex items-center gap-1 cursor-pointer">
                        <Pencil className="w-3 h-3" /> Edit
                      </button>{' '}
                      <button type="button" onClick={() => setDeleteTarget(rec)} className="px-2 py-1 rounded-md border border-rose-300 text-rose-600 font-semibold inline-flex items-center gap-1 cursor-pointer">
                        <Trash2 className="w-3 h-3" /> Hapus
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={canEdit ? 9 : 8} className="border border-slate-200 dark:border-slate-700 py-6 text-center text-slate-500">
                  Belum ada jadwal {NAMA_LABEL[jenis].toLowerCase()} pada tahun ini.
                  {canEdit ? ' Tekan Tambah Jadwal Pengujian untuk menambah.' : ''}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {formOpen && canEdit && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-3" role="dialog" aria-label={`Formulir jadwal ${NAMA_LABEL[jenis]}`}>
          <form onSubmit={handleSubmit} className={`w-full max-w-lg rounded-2xl p-5 space-y-3 max-h-[92vh] overflow-y-auto ${isDark ? 'bg-slate-900' : 'bg-white'}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">{editing ? 'Edit Jadwal Pengujian' : 'Tambah Jadwal Pengujian'}</h3>
              <button type="button" aria-label="Tutup formulir" onClick={() => setFormOpen(false)} className="p-1 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <label className="block text-[11px] font-semibold">Tahun
              <select value={String(form.tahun)} onChange={(e) => setForm({ ...form, tahun: Number(e.target.value) })} className={inputClass}>
                {years.map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
            </label>
            <label className="block text-[11px] font-semibold">Nama Pengujian
              <input required value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} className={inputClass} />
            </label>
            <label className="block text-[11px] font-semibold">Hari/Tanggal
              <input value={form.hariTanggal ?? ''} onChange={(e) => setForm({ ...form, hariTanggal: e.target.value })} placeholder="mis. 18-20 Februari 2027" className={inputClass} />
            </label>
            <label className="block text-[11px] font-semibold">Waktu
              <textarea value={form.waktu ?? ''} onChange={(e) => setForm({ ...form, waktu: e.target.value })} rows={2} placeholder={'09.00 -12.00\n14.00 - 16.00'} className={inputClass} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-[11px] font-semibold">Total Jam Pengujian
                <input value={form.totalJamPengujian ?? ''} onChange={(e) => setForm({ ...form, totalJamPengujian: e.target.value })} className={inputClass} />
              </label>
              <label className="block text-[11px] font-semibold">Total Peserta
                <input value={form.totalPeserta ?? ''} onChange={(e) => setForm({ ...form, totalPeserta: e.target.value })} placeholder="mis. 40 Orang" className={inputClass} />
              </label>
            </div>
            <label className="block text-[11px] font-semibold">Pemateri/Petugas
              <input value={form.petugas ?? ''} onChange={(e) => setForm({ ...form, petugas: e.target.value })} className={inputClass} />
            </label>
            <label className="block text-[11px] font-semibold">Keterangan
              <select value={form.keterangan || 'Belum Selesai'} onChange={(e) => setForm({ ...form, keterangan: e.target.value })} className={inputClass}>
                {KETERANGAN_OPTIONS.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </label>
            {formError && <p className="text-xs font-semibold text-rose-600">{formError}</p>}
            <button type="submit" disabled={submitting} className="w-full min-h-[42px] rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-sm font-semibold cursor-pointer disabled:opacity-60">
              {submitting ? 'Menyimpan…' : 'Simpan Jadwal Pengujian'}
            </button>
          </form>
        </div>
      )}
      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        itemName={deleteTarget?.jadwalPengujianData?.nama ?? deleteTarget?.title ?? ''}
        itemDetail={deleteTarget?.code}
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </section>
  );
}
