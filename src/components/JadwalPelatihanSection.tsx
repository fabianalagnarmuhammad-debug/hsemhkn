import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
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
import type { HseRecord, JadwalPelatihanPayload, SessionUser } from '../types/hse';
import { canViewJadwalPelatihan, isFullAccess } from '../utils/authAccess';
import {
  clearFormDraftKey,
  loadFormDraft,
  saveFormDraft,
} from '../utils/employeeCoverage';
import { loadExportRecipients } from '../utils/exportSignature';
import { downloadJadwalTabelExcel } from '../utils/jadwalTabelExport';
import {
  JADWAL_PELATIHAN_SEED_2026,
  JADWAL_PELATIHAN_SUBCATEGORY,
  emailReminderKey,
  formatJadwalJam,
  formatJadwalTanggalId,
  isJadwalPelatihanRecord,
  jadwalPelatihanReminders,
  jadwalTahunOf,
  jakartaTodayIso,
  parseHariTanggalToIso,
  parseWaktuMulai,
} from '../utils/jadwalPelatihan';
import type { ThemeMode } from '../utils/theme';

interface JadwalPelatihanSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord?: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateRecord?: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
}

const DRAFT_KEY = 'mhkn_hse_jadwal_pelatihan_draft_v1';

const KETERANGAN_OPTIONS = ['Belum Selesai', 'Selesai', 'Belum Dilaksanakan', 'Reschedule'];

function emptyForm(yearFilter: string): JadwalPelatihanPayload {
  const today = jakartaTodayIso();
  const tahun =
    yearFilter !== 'SEMUA' ? Number(yearFilter) : Number(today.slice(0, 4));
  return {
    agenda: '',
    tanggal: '',
    jamMulai: '',
    jamSelesai: '',
    tempat: '',
    tahun,
    keterangan: 'Belum Selesai',
    hariTanggal: '',
    waktu: '',
    totalJamPelatihan: '',
    totalPeserta: '',
    pemateri: 'Tim HSE',
  };
}

/** Baris data awal 2026 dari tabel contoh, sebagai record tampilan. */
function seedRecord(row: (typeof JADWAL_PELATIHAN_SEED_2026)[number]): HseRecord {
  const tanggal = parseHariTanggalToIso(row.hari, 2026);
  return {
    id: `seed-jadwal-2026-${row.no}`,
    moduleId: 'pelatihan',
    subCategory: JADWAL_PELATIHAN_SUBCATEGORY,
    title: row.nama,
    location: '',
    date: tanggal,
    status: row.ket === 'Selesai' ? 'Selesai' : 'Dalam Proses',
    pic: row.pemateri,
    createdAt: '',
    createdBy: '',
    jadwalPelatihanData: {
      agenda: row.nama,
      tanggal,
      jamMulai: parseWaktuMulai(row.waktu),
      tempat: '',
      tahun: 2026,
      keterangan: row.ket,
      no: row.no,
      hariTanggal: row.hari,
      waktu: row.waktu,
      totalJamPelatihan: row.jam,
      totalPeserta: row.peserta,
      pemateri: row.pemateri,
      seedKey: `2026-${row.no}`,
    },
  } as unknown as HseRecord;
}

function keteranganChipClass(keterangan?: string): string {
  if (keterangan === 'Selesai')
    return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200';
  if (keterangan === 'Reschedule')
    return 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200';
  return 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200';
}

/**
 * Jadwal Pelatihan — Tata Kelola HSE → Pelatihan, mengikuti
 * tabel contoh pengguna "LIST TRAINING HSE & FMSGA MHKN"
 * dengan dropdown tahun (paling atas di bagian Pelatihan).
 *
 * Kolom persis contoh: No | Nama Training | Hari/Tanggal |
 * Waktu | Total Jam Pelatihan | Total Peserta | Pemateri |
 * Keterangan (chip Selesai hijau muda / Belum Selesai kuning
 * pucat). Data awal 2026 = 38 baris contoh. Hanya HSE
 * (Fabian & Unit HSE) dan HC yang melihat bagian ini; HC hanya
 * melihat (+ Export Tabel Excel), input/edit/hapus hanya HSE.
 * Pengingat H-7 s.d. H-1 tampil di sini dan sebagai banner di
 * seluruh web app (JadwalPelatihanReminderBanner di App.tsx).
 * Tersambung spreadsheet sejak versi pertama: record
 * jadwalPelatihanData kelompok recordLain, tab tersendiri
 * jadwal_pelatihan (pola Monitoring MCU), Sheets otomatis
 * tanpa saklar/panel.
 */
export function JadwalPelatihanSection({
  user,
  theme,
  records,
  onCreateRecord,
  onUpdateRecord,
  onDeleteRecord,
}: JadwalPelatihanSectionProps) {
  const isDark = theme === 'dark';
  const canView = canViewJadwalPelatihan(user.accessRole);
  const canEdit = isFullAccess(user.accessRole) && Boolean(onCreateRecord);
  const todayIso = jakartaTodayIso();
  const [yearFilter, setYearFilter] = useState<string>(todayIso.slice(0, 4));
  const [searchQuery, setSearchQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<HseRecord | null>(null);
  const [form, setForm] = useState<JadwalPelatihanPayload>(() =>
    emptyForm(todayIso.slice(0, 4))
  );
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const jadwalRecords = useMemo(() => {
    const real = records.filter(
      (rec) => isJadwalPelatihanRecord(rec) && !rec.jadwalPelatihanData?.seedDeleted
    );
    const overridden = new Set(
      records
        .map((rec) => rec.jadwalPelatihanData?.seedKey)
        .filter((key): key is string => Boolean(key))
    );
    const seeds = JADWAL_PELATIHAN_SEED_2026.filter(
      (row) => !overridden.has(`2026-${row.no}`)
    ).map(seedRecord);
    return [...real, ...seeds].sort(
      (a, b) =>
        jadwalTahunOf(a).localeCompare(jadwalTahunOf(b)) ||
        (a.jadwalPelatihanData?.no ?? 9999) - (b.jadwalPelatihanData?.no ?? 9999) ||
        (a.jadwalPelatihanData?.tanggal || a.date).localeCompare(
          b.jadwalPelatihanData?.tanggal || b.date
        )
    );
  }, [records]);
  const reminders = useMemo(
    () => jadwalPelatihanReminders(jadwalRecords, todayIso),
    [jadwalRecords, todayIso]
  );
  const years = useMemo(() => {
    const currentYear = Number(todayIso.slice(0, 4));
    const set = new Set<string>([
      '2025',
      '2026',
      String(currentYear),
      String(currentYear + 1),
      String(currentYear + 2),
      ...jadwalRecords.map(jadwalTahunOf).filter((y) => /^\d{4}$/.test(y)),
    ]);
    return Array.from(set).sort();
  }, [jadwalRecords, todayIso]);
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jadwalRecords.filter((rec) => {
      if (yearFilter !== 'SEMUA' && jadwalTahunOf(rec) !== yearFilter) return false;
      if (!q) return true;
      const d = rec.jadwalPelatihanData;
      // Alias lama: mencari "K3L" tetap menemukan baris HSE, dan sebaliknya
      // untuk baris lama yang tersimpan sebagai Tim K3L.
      const hay = [d?.agenda, d?.hariTanggal, d?.pemateri, d?.keterangan, rec.code]
        .join(' ')
        .toLowerCase()
        .replace(/k3l/g, 'hse');
      return hay.includes(q.replace(/k3l/g, 'hse'));
    });
  }, [jadwalRecords, yearFilter, searchQuery]);
  const recipientsWithEmail = loadExportRecipients().filter((r) =>
    r.email?.trim()
  );

  useEffect(() => {
    if (formOpen && !editing) saveFormDraft(DRAFT_KEY, form);
  }, [form, formOpen, editing]);

  if (!canView) return null;

  const openCreateModal = () => {
    if (!canEdit) return;
    setEditing(null);
    setForm(loadFormDraft<JadwalPelatihanPayload>(DRAFT_KEY) ?? emptyForm(yearFilter));
    setFormError('');
    setFormOpen(true);
  };
  const openEditModal = (rec: HseRecord) => {
    if (!canEdit || !rec.jadwalPelatihanData) return;
    setEditing(rec);
    setForm({
      ...emptyForm(yearFilter),
      ...rec.jadwalPelatihanData,
      hariTanggal:
        rec.jadwalPelatihanData.hariTanggal ||
        formatJadwalTanggalId(rec.jadwalPelatihanData.tanggal),
      waktu:
        rec.jadwalPelatihanData.waktu ||
        formatJadwalJam(rec.jadwalPelatihanData.jamMulai, rec.jadwalPelatihanData.jamSelesai),
      pemateri: rec.jadwalPelatihanData.pemateri || 'Tim HSE',
      keterangan: rec.jadwalPelatihanData.keterangan || 'Belum Selesai',
    });
    setFormError('');
    setFormOpen(true);
  };
  const exportTabel = () => {
    void downloadJadwalTabelExcel({
      title:
        yearFilter === 'SEMUA'
          ? 'LIST TRAINING HSE & FMSGA MHKN'
          : `LIST TRAINING HSE & FMSGA MHKN ${yearFilter}`,
      filename: `list-training-${yearFilter}.xlsx`,
      sheetName: yearFilter === 'SEMUA' ? 'List Training' : `List Training ${yearFilter}`,
      headers: ['No', 'Nama Training', 'Hari/Tanggal', 'Waktu', 'Total Jam Pelatihan', 'Total Peserta', 'Pemateri', 'Keterangan'],
      columnWidths: [6, 42, 20, 20, 14, 14, 20, 18],
      rows: filtered.map((rec, idx) => {
        const d = rec.jadwalPelatihanData;
        return [
          String(d?.no ?? idx + 1),
          d?.agenda ?? rec.title,
          d?.hariTanggal ?? '',
          d?.waktu ?? '',
          d?.totalJamPelatihan ?? '',
          d?.totalPeserta ?? '',
          d?.pemateri ?? '',
          d?.keterangan ?? '',
        ];
      }),
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit || !onCreateRecord) return;
    if (!form.agenda.trim()) {
      setFormError('Nama Training wajib diisi.');
      return;
    }
    setSubmitting(true);
    setFormError('');
    const tahun = Number(form.tahun) || Number(todayIso.slice(0, 4));
    const tanggal = parseHariTanggalToIso(form.hariTanggal || '', tahun);
    const tanggalBerubah =
      editing?.jadwalPelatihanData &&
      editing.jadwalPelatihanData.tanggal !== tanggal;
    const sameYear = jadwalRecords.filter((rec) => jadwalTahunOf(rec) === String(tahun));
    const no =
      form.no ??
      editing?.jadwalPelatihanData?.no ??
      sameYear.reduce((max, rec) => Math.max(max, rec.jadwalPelatihanData?.no ?? 0), 0) + 1;
    const payload = {
      moduleId: 'pelatihan',
      subCategory: JADWAL_PELATIHAN_SUBCATEGORY,
      title: form.agenda.trim(),
      reportTitle: `Jadwal Pelatihan — ${form.agenda.trim()}`,
      location: '',
      date: tanggal || `${tahun}-01-01`,
      status: form.keterangan === 'Selesai' ? 'Selesai' : 'Dalam Proses',
      pic: form.pemateri?.trim() || user.name,
      notes: form.keterangan || undefined,
      jadwalPelatihanData: {
        agenda: form.agenda.trim(),
        tanggal,
        jamMulai: parseWaktuMulai(form.waktu || ''),
        tempat: '',
        tahun,
        keterangan: form.keterangan || 'Belum Selesai',
        no,
        hariTanggal: form.hariTanggal?.trim() || '',
        waktu: form.waktu?.trim() || '',
        totalJamPelatihan: form.totalJamPelatihan?.trim() || '',
        totalPeserta: form.totalPeserta?.trim() || '',
        pemateri: form.pemateri?.trim() || '',
        seedKey: editing?.jadwalPelatihanData?.seedKey,
        emailPengingat: tanggalBerubah
          ? undefined
          : editing?.jadwalPelatihanData?.emailPengingat,
      } satisfies JadwalPelatihanPayload,
    };
    try {
      // Baris data awal contoh belum tersimpan sebagai record:
      // editnya membuat record pengganti (seedKey sama) yang
      // tersinkron spreadsheet; baris contohnya tidak tampil lagi.
      const isSeedRow = editing?.id.startsWith('seed-jadwal-');
      if (editing && !isSeedRow && onUpdateRecord) await onUpdateRecord(editing.id, payload);
      else await onCreateRecord(payload);
      clearFormDraftKey(DRAFT_KEY);
      setYearFilter(String(tahun));
      setFormOpen(false);
      setEditing(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan jadwal pelatihan.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !onDeleteRecord || !canEdit) return;
    setDeleting(true);
    try {
      const d = deleteTarget.jadwalPelatihanData;
      if (deleteTarget.id.startsWith('seed-jadwal-') && onCreateRecord && d) {
        // Baris data awal: simpan penanda hapus agar tidak muncul lagi.
        await onCreateRecord({
          moduleId: 'pelatihan',
          subCategory: JADWAL_PELATIHAN_SUBCATEGORY,
          title: d.agenda,
          location: '',
          date: d.tanggal || `${d.tahun}-01-01`,
          status: 'Dalam Proses',
          pic: user.name,
          jadwalPelatihanData: { ...d, seedDeleted: true },
        });
      } else if (d?.seedKey && onUpdateRecord) {
        await onUpdateRecord(deleteTarget.id, {
          jadwalPelatihanData: { ...d, seedDeleted: true },
        });
      } else {
        await onDeleteRecord(deleteTarget.id);
      }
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
            ? 'LIST TRAINING HSE & FMSGA MHKN'
            : `LIST TRAINING HSE & FMSGA MHKN ${yearFilter}`}
        </h3>
        <label className="text-[11px] font-semibold">
          Tahun
          <select
            aria-label="Filter tahun jadwal pelatihan"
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
            aria-label="Cari jadwal pelatihan"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama training / pemateri"
            className="min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent pl-8 pr-3 text-sm"
          />
        </label>
        <button type="button" onClick={exportTabel} className="min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
          <Download className="w-3.5 h-3.5" /> Export Tabel
        </button>
        {canEdit && (
          <button type="button" onClick={openCreateModal} className="min-h-[40px] px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <Plus className="w-4 h-4" /> Tambah Training
          </button>
        )}
      </div>

      {reminders.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40 p-3 space-y-1.5">
          <p className="text-xs font-bold text-amber-900 dark:text-amber-100 inline-flex items-center gap-1.5">
            <BellRing className="w-3.5 h-3.5" /> Pengingat Pelatihan (H-7 s.d. H-1)
          </p>
          {reminders.map(({ record, daysLeft }) => {
            const d = record.jadwalPelatihanData;
            return (
              <p key={record.id} className="text-xs text-amber-900 dark:text-amber-100">
                <span className="font-bold">H-{daysLeft}</span> — {d?.agenda ?? record.title},{' '}
                {d?.hariTanggal || formatJadwalTanggalId(d?.tanggal || record.date)}
                {d?.waktu ? `, ${d.waktu.replace(/\n/g, ' & ')}` : ''}.
              </p>
            );
          })}
          {recipientsWithEmail.length === 0 && (
            <p className="text-[11px] text-amber-800 dark:text-amber-200">
              Email pengingat belum terkirim: daftar penerima belum ada yang
              memiliki alamat email. Isi email penerima di Kontrol Pengguna agar
              pengingat H-7 s.d. H-1 juga terkirim lewat email.
            </p>
          )}
        </div>
      )}

      {/* HP: kartu per baris supaya delapan kolom contoh tampil utuh
          tanpa gulir menyamping atau terpotong (pola Pengujian MCFA). */}
      <div className="space-y-2 md:hidden">
        {filtered.map((rec, idx) => {
          const d = rec.jadwalPelatihanData;
          const label = 'text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400';
          const value = 'text-xs font-medium break-words';
          return (
            <div key={rec.id} className="rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-3 space-y-2.5">
              <div className="flex items-start gap-2">
                <span className="shrink-0 rounded-md bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[11px] font-bold tabular-nums">
                  {d?.no ?? idx + 1}
                </span>
                <p className="min-w-0 flex-1 text-xs font-bold leading-snug whitespace-pre-wrap break-words">
                  {d?.agenda ?? rec.title}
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
                  <p className={label}>Total Jam Pelatihan</p>
                  <p className={value}>{d?.totalJamPelatihan || '-'}</p>
                </div>
                <div className="min-w-0">
                  <p className={label}>Total Peserta</p>
                  <p className={value}>{d?.totalPeserta || '-'}</p>
                </div>
                <div className="col-span-2 min-w-0">
                  <p className={label}>Pemateri</p>
                  <p className={value}>{d?.pemateri || '-'}</p>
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
            Belum ada training pada tahun ini.
            {canEdit ? ' Tekan Tambah Training untuk menambah.' : ''}
          </p>
        )}
      </div>

      <div className="overflow-x-auto hidden md:block">
        <table className="w-full text-xs min-w-[880px] border-collapse">
          <thead>
            <tr>
              {['No', 'Nama Training', 'Hari/Tanggal', 'Waktu', 'Total Jam Pelatihan', 'Total Peserta', 'Pemateri', 'Keterangan'].map((head) => (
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
              const d = rec.jadwalPelatihanData;
              const cell = 'border border-slate-200 dark:border-slate-700 px-2 py-2 text-center align-middle';
              return (
                <tr key={rec.id}>
                  <td className={cell}>{d?.no ?? idx + 1}</td>
                  <td className="border border-slate-200 dark:border-slate-700 px-2 py-2 text-left align-middle whitespace-pre-wrap">{d?.agenda ?? rec.title}</td>
                  <td className={cell}>{d?.hariTanggal || '-'}</td>
                  <td className={`${cell} whitespace-pre-line`}>{d?.waktu || '-'}</td>
                  <td className={cell}>{d?.totalJamPelatihan || '-'}</td>
                  <td className={cell}>{d?.totalPeserta || '-'}</td>
                  <td className={cell}>{d?.pemateri || '-'}</td>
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
                  Belum ada training pada tahun ini.
                  {canEdit ? ' Tekan Tambah Training untuk menambah.' : ''}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {formOpen && canEdit && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-3" role="dialog" aria-label="Formulir jadwal pelatihan">
          <form onSubmit={handleSubmit} className={`w-full max-w-lg rounded-2xl p-5 space-y-3 max-h-[92vh] overflow-y-auto ${isDark ? 'bg-slate-900' : 'bg-white'}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">{editing ? 'Edit Training' : 'Tambah Training'}</h3>
              <button type="button" aria-label="Tutup formulir" onClick={() => setFormOpen(false)} className="p-1 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <label className="block text-[11px] font-semibold">Tahun
              <select value={String(form.tahun)} onChange={(e) => setForm({ ...form, tahun: Number(e.target.value) })} className={inputClass}>
                {years.map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
            </label>
            <label className="block text-[11px] font-semibold">Nama Training
              <input required value={form.agenda} onChange={(e) => setForm({ ...form, agenda: e.target.value })} className={inputClass} />
            </label>
            <label className="block text-[11px] font-semibold">Hari/Tanggal
              <input value={form.hariTanggal ?? ''} onChange={(e) => setForm({ ...form, hariTanggal: e.target.value })} placeholder="mis. 18-20 Februari 2026" className={inputClass} />
            </label>
            <label className="block text-[11px] font-semibold">Waktu
              <textarea value={form.waktu ?? ''} onChange={(e) => setForm({ ...form, waktu: e.target.value })} rows={2} placeholder={'09.00 -12.00\n14.00 - 16.00'} className={inputClass} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-[11px] font-semibold">Total Jam Pelatihan
                <input value={form.totalJamPelatihan ?? ''} onChange={(e) => setForm({ ...form, totalJamPelatihan: e.target.value })} className={inputClass} />
              </label>
              <label className="block text-[11px] font-semibold">Total Peserta
                <input value={form.totalPeserta ?? ''} onChange={(e) => setForm({ ...form, totalPeserta: e.target.value })} placeholder="mis. 40 Orang" className={inputClass} />
              </label>
            </div>
            <label className="block text-[11px] font-semibold">Pemateri
              <input value={form.pemateri ?? ''} onChange={(e) => setForm({ ...form, pemateri: e.target.value })} className={inputClass} />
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
              {submitting ? 'Menyimpan…' : 'Simpan Training'}
            </button>
          </form>
        </div>
      )}
      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        itemName={deleteTarget?.jadwalPelatihanData?.agenda ?? deleteTarget?.title ?? ''}
        itemDetail={deleteTarget?.code}
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </section>
  );
}

interface JadwalPelatihanReminderBannerProps {
  user: SessionUser;
  records: HseRecord[];
  /** Sembunyikan tampilan banner (mis. sedang di bagian Pelatihan); email tetap berjalan. */
  hideVisual?: boolean;
  onOpenJadwal?: () => void;
  onUpdateRecord?: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
}

/**
 * Banner pengingat jadwal pelatihan di seluruh web app untuk
 * HSE & HC: tampil setiap hari mulai H-7 sampai H-1.
 *
 * Email pengingat mengikuti pola email keterlambatan Peminjaman
 * APD: dikirim lewat /api/notify-verifier (Resend) hanya ke
 * penerima daftar verifikator yang sudah punya alamat email,
 * sekali per hari-H per jadwal (penanda emailPengingat di
 * payload, tersinkron spreadsheet). Daftar penerima resmi
 * belum ada emailnya, jadi untuk saat ini email belum terkirim
 * dan batas itu dinyatakan di banner. Pengiriman dipicu saat
 * web app dibuka akun HSE (HC hanya melihat, tidak mengubah
 * data, jadi penanda tidak bisa disimpan dari sesi HC); tanpa
 * server terjadwal, email tidak terkirim bila tidak ada akun
 * HSE yang membuka web app pada hari-H itu.
 */
export function JadwalPelatihanReminderBanner({
  user,
  records,
  hideVisual,
  onOpenJadwal,
  onUpdateRecord,
}: JadwalPelatihanReminderBannerProps) {
  const canView = canViewJadwalPelatihan(user.accessRole);
  const todayIso = jakartaTodayIso();
  const reminders = useMemo(() => {
    if (!canView) return [];
    const overridden = new Set(
      records.map((rec) => rec.jadwalPelatihanData?.seedKey).filter(Boolean)
    );
    const seeds = JADWAL_PELATIHAN_SEED_2026.filter(
      (row) => !overridden.has(`2026-${row.no}`)
    ).map(seedRecord);
    return jadwalPelatihanReminders([...records, ...seeds], todayIso);
  }, [canView, records, todayIso]);
  const [emailNote, setEmailNote] = useState('');
  const notifiedRef = useRef<Set<string>>(new Set());
  const remindersKey = reminders
    .map(({ record, daysLeft }) => `${record.id}:H-${daysLeft}`)
    .join(',');

  useEffect(() => {
    if (!canView || reminders.length === 0) return;
    const recipientsWithEmail = loadExportRecipients().filter((r) =>
      r.email?.trim()
    );
    if (recipientsWithEmail.length === 0) {
      setEmailNote(
        'Email pengingat belum terkirim: daftar penerima belum ada yang memiliki alamat email. Isi email penerima di Kontrol Pengguna agar pengingat ini juga terkirim lewat email.'
      );
      return;
    }
    // HC hanya melihat: pengiriman + penanda email hanya dari
    // sesi HSE agar tidak melanggar ruang lingkup lihat-saja HC.
    if (!isFullAccess(user.accessRole) || !onUpdateRecord) return;
    for (const { record, daysLeft } of reminders) {
      const d = record.jadwalPelatihanData;
      if (!d) continue;
      const key = emailReminderKey(d.tanggal, daysLeft);
      if (d.emailPengingat?.[key] || notifiedRef.current.has(`${record.id}:${key}`)) {
        continue;
      }
      notifiedRef.current.add(`${record.id}:${key}`);
      void (async () => {
        let status = 'gagal';
        for (const recipient of recipientsWithEmail) {
          try {
            const res = await fetch('/api/notify-verifier', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                kind: 'jadwal-pelatihan',
                to: recipient.email,
                recipientName: recipient.name,
                title: `Pengingat H-${daysLeft}: ${d.agenda}`,
                message: `Training "${d.agenda}" dijadwalkan ${d.hariTanggal || formatJadwalTanggalId(d.tanggal)}${d.waktu ? `, ${d.waktu.replace(/\n/g, ' & ')}` : ''} (H-${daysLeft}). Silakan buka menu Tata Kelola HSE > Pelatihan untuk melihat tabelnya.`,
              }),
            });
            const data = (await res.json().catch(() => ({}))) as { status?: string };
            if (data.status === 'terkirim') status = 'terkirim';
            else if (data.status === 'belum-terkonfigurasi') status = 'belum-terkonfigurasi';
          } catch {
            /* status tetap gagal, dicatat apa adanya */
          }
        }
        try {
          await onUpdateRecord(record.id, {
            jadwalPelatihanData: {
              ...d,
              emailPengingat: {
                ...(d.emailPengingat ?? {}),
                [key]: { status, attemptedAt: new Date().toISOString() },
              },
            },
          });
        } catch {
          /* penanda email gagal disimpan; pengingat web tetap tampil */
        }
        setEmailNote(
          status === 'terkirim'
            ? 'Email pengingat terkirim ke penerima yang memiliki email.'
            : 'Email pengingat belum terkirim (layanan email belum aktif/gagal); pengingat di web tetap tampil.'
        );
      })();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remindersKey]);

  if (!canView || hideVisual || reminders.length === 0) return null;

  return (
    <div className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40 p-4 space-y-2 no-print">
      <p className="text-sm font-bold text-amber-900 dark:text-amber-100 inline-flex items-center gap-2">
        <BellRing className="w-4 h-4" /> Pengingat Jadwal Pelatihan
      </p>
      {reminders.map(({ record, daysLeft }) => {
        const d = record.jadwalPelatihanData;
        return (
          <p key={record.id} className="text-xs sm:text-sm text-amber-900 dark:text-amber-100">
            <span className="font-bold">H-{daysLeft}</span> — {d?.agenda ?? record.title},{' '}
            {d?.hariTanggal || formatJadwalTanggalId(d?.tanggal || record.date)}
            {d?.waktu ? `, ${d.waktu.replace(/\n/g, ' & ')}` : ''}.</p>
        );
      })}
      {emailNote && (
        <p className="text-[11px] text-amber-800 dark:text-amber-200">{emailNote}</p>
      )}
      {onOpenJadwal && (
        <button
          type="button"
          onClick={onOpenJadwal}
          className="min-h-[40px] px-3.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <CalendarDays className="w-4 h-4" /> Lihat Jadwal Pelatihan
        </button>
      )}
    </div>
  );
}
