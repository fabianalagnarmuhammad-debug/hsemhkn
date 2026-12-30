import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  BellRing,
  CalendarDays,
  Clock,
  Download,
  MapPin,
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
  downloadCsv,
  loadFormDraft,
  saveFormDraft,
} from '../utils/employeeCoverage';
import { loadExportRecipients } from '../utils/exportSignature';
import {
  JADWAL_PELATIHAN_SUBCATEGORY,
  daysUntilJadwal,
  emailReminderKey,
  formatJadwalJam,
  formatJadwalTanggalId,
  isJadwalPelatihanRecord,
  jadwalPelatihanReminders,
  jadwalStatusLabel,
  jadwalTahunOf,
  jakartaTodayIso,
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

function emptyForm(yearFilter: string): JadwalPelatihanPayload {
  const today = jakartaTodayIso();
  const tahun =
    yearFilter !== 'SEMUA' ? Number(yearFilter) : Number(today.slice(0, 4));
  return {
    agenda: '',
    tanggal: `${tahun}-${today.slice(5)}`,
    jamMulai: '09:00',
    jamSelesai: '',
    tempat: '',
    tahun,
    keterangan: '',
  };
}

function statusPillClass(daysLeft: number | null): string {
  if (daysLeft === null) return 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300';
  if (daysLeft >= 1 && daysLeft <= 7)
    return 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200';
  if (daysLeft === 0)
    return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200';
  if (daysLeft > 7)
    return 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200';
  return 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400';
}

/**
 * Jadwal Pelatihan Setahun — Tata Kelola HSE → Pelatihan →
 * Jadwal Pelatihan Setahun (paling atas di bagian Pelatihan,
 * sebelum diagram peserta).
 *
 * Unit HSE mengatur jadwal semua pelatihan: agenda/judul,
 * tanggal, jam, tempat, dengan dropdown tahun. Hanya HSE
 * (Fabian & Unit HSE) dan HC yang melihat bagian ini; HC hanya
 * melihat (+ ekspor CSV), input/edit/hapus hanya HSE.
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

  const jadwalRecords = useMemo(
    () =>
      records
        .filter(isJadwalPelatihanRecord)
        .sort(
          (a, b) =>
            (a.jadwalPelatihanData?.tanggal || a.date).localeCompare(
              b.jadwalPelatihanData?.tanggal || b.date
            ) ||
            (a.jadwalPelatihanData?.jamMulai || '').localeCompare(
              b.jadwalPelatihanData?.jamMulai || ''
            )
        ),
    [records]
  );
  const reminders = useMemo(
    () => jadwalPelatihanReminders(records, todayIso),
    [records, todayIso]
  );
  const years = useMemo(() => {
    const currentYear = Number(todayIso.slice(0, 4));
    const set = new Set<string>([
      String(currentYear),
      String(currentYear + 1),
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
      return [d?.agenda, d?.tempat, d?.keterangan, rec.code]
        .join(' ')
        .toLowerCase()
        .includes(q);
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
    setForm({ ...emptyForm(yearFilter), ...rec.jadwalPelatihanData });
    setFormError('');
    setFormOpen(true);
  };
  const exportCsv = () => {
    downloadCsv(`jadwal-pelatihan-${yearFilter}.csv`, [
      ['Agenda/Judul Pelatihan', 'Tanggal', 'Jam Mulai', 'Jam Selesai', 'Tempat', 'Tahun', 'Status', 'Keterangan'],
      ...filtered.map((rec) => {
        const d = rec.jadwalPelatihanData;
        return [
          d?.agenda ?? rec.title,
          d?.tanggal ?? rec.date,
          d?.jamMulai ?? '',
          d?.jamSelesai ?? '',
          d?.tempat ?? rec.location,
          jadwalTahunOf(rec),
          jadwalStatusLabel(daysUntilJadwal(d?.tanggal || rec.date, todayIso)),
          d?.keterangan ?? '',
        ];
      }),
    ]);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit || !onCreateRecord) return;
    if (!form.agenda.trim() || !form.tanggal || !form.jamMulai || !form.tempat.trim()) {
      setFormError('Agenda/judul, tanggal, jam mulai, dan tempat wajib diisi.');
      return;
    }
    if (form.jamSelesai && form.jamSelesai <= form.jamMulai) {
      setFormError('Jam selesai harus sesudah jam mulai.');
      return;
    }
    setSubmitting(true);
    setFormError('');
    const tahun = Number(form.tanggal.slice(0, 4));
    const tanggalBerubah =
      editing?.jadwalPelatihanData &&
      editing.jadwalPelatihanData.tanggal !== form.tanggal;
    const payload = {
      moduleId: 'pelatihan',
      subCategory: JADWAL_PELATIHAN_SUBCATEGORY,
      title: form.agenda.trim(),
      reportTitle: `Jadwal Pelatihan — ${form.agenda.trim()}`,
      location: form.tempat.trim(),
      date: form.tanggal,
      status: 'Dalam Proses',
      pic: user.name,
      notes: form.keterangan?.trim() || undefined,
      jadwalPelatihanData: {
        agenda: form.agenda.trim(),
        tanggal: form.tanggal,
        jamMulai: form.jamMulai,
        jamSelesai: form.jamSelesai || undefined,
        tempat: form.tempat.trim(),
        tahun,
        keterangan: form.keterangan?.trim() || undefined,
        // Penanda email pengingat dipertahankan saat edit; bila
        // tanggal berubah, pengingat dihitung ulang dari tanggal
        // baru sehingga penanda lama dibuang.
        emailPengingat: tanggalBerubah
          ? undefined
          : editing?.jadwalPelatihanData?.emailPengingat,
      } satisfies JadwalPelatihanPayload,
    };
    try {
      if (editing && onUpdateRecord) await onUpdateRecord(editing.id, payload);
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
        <h3 className="text-sm font-bold mr-auto">Jadwal Pelatihan Setahun</h3>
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
            placeholder="Cari agenda / tempat"
            className="min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent pl-8 pr-3 text-sm"
          />
        </label>
        <button type="button" onClick={exportCsv} className="min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
          <Download className="w-3.5 h-3.5" /> Export Jadwal Pelatihan
        </button>
        {canEdit && (
          <button type="button" onClick={openCreateModal} className="min-h-[40px] px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <Plus className="w-4 h-4" /> Input Jadwal Pelatihan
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
                {formatJadwalTanggalId(d?.tanggal || record.date)},{' '}
                {formatJadwalJam(d?.jamMulai, d?.jamSelesai)} di {d?.tempat ?? record.location}.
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

      <div className="overflow-x-auto">
        <table className="w-full text-xs min-w-[760px]">
          <thead>
            <tr className="text-left text-slate-500 dark:text-slate-400">
              <th className="py-2 pr-3">Agenda/Judul Pelatihan</th>
              <th className="py-2 pr-3">Tanggal</th>
              <th className="py-2 pr-3">Jam</th>
              <th className="py-2 pr-3">Tempat</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2 pr-3">Keterangan</th>
              {canEdit && <th className="py-2">Aksi</th>}
            </tr>
          </thead>
          <tbody>
            {filtered.map((rec) => {
              const d = rec.jadwalPelatihanData;
              const daysLeft = daysUntilJadwal(d?.tanggal || rec.date, todayIso);
              return (
                <tr key={rec.id} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="py-2 pr-3 font-semibold">{d?.agenda ?? rec.title}</td>
                  <td className="py-2 pr-3 whitespace-nowrap">{formatJadwalTanggalId(d?.tanggal || rec.date)}</td>
                  <td className="py-2 pr-3 whitespace-nowrap">{formatJadwalJam(d?.jamMulai, d?.jamSelesai)}</td>
                  <td className="py-2 pr-3">{d?.tempat ?? rec.location}</td>
                  <td className="py-2 pr-3 whitespace-nowrap">
                    <span className={`px-2 py-0.5 rounded-full font-bold ${statusPillClass(daysLeft)}`}>
                      {jadwalStatusLabel(daysLeft)}
                    </span>
                  </td>
                  <td className="py-2 pr-3">{d?.keterangan || '-'}</td>
                  {canEdit && (
                    <td className="py-2 whitespace-nowrap">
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
                <td colSpan={7} className="py-6 text-center text-slate-500">
                  Belum ada jadwal pelatihan pada tahun ini.
                  {canEdit ? ' Tekan Input Jadwal Pelatihan untuk menambah.' : ''}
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
              <h3 className="text-sm font-bold">{editing ? 'Edit Jadwal Pelatihan' : 'Input Jadwal Pelatihan'}</h3>
              <button type="button" aria-label="Tutup formulir" onClick={() => setFormOpen(false)} className="p-1 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <label className="block text-[11px] font-semibold">Agenda/Judul Pelatihan
              <input required value={form.agenda} onChange={(e) => setForm({ ...form, agenda: e.target.value })} className={inputClass} />
            </label>
            <label className="block text-[11px] font-semibold">Tanggal
              <input type="date" required value={form.tanggal} onChange={(e) => setForm({ ...form, tanggal: e.target.value, tahun: Number(e.target.value.slice(0, 4)) || form.tahun })} className={inputClass} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-[11px] font-semibold">Jam Mulai
                <input type="time" required value={form.jamMulai} onChange={(e) => setForm({ ...form, jamMulai: e.target.value })} className={inputClass} />
              </label>
              <label className="block text-[11px] font-semibold">Jam Selesai (boleh kosong)
                <input type="time" value={form.jamSelesai ?? ''} onChange={(e) => setForm({ ...form, jamSelesai: e.target.value })} className={inputClass} />
              </label>
            </div>
            <label className="block text-[11px] font-semibold">Tempat
              <input required value={form.tempat} onChange={(e) => setForm({ ...form, tempat: e.target.value })} className={inputClass} />
            </label>
            <label className="block text-[11px] font-semibold">Keterangan (boleh kosong)
              <textarea value={form.keterangan ?? ''} onChange={(e) => setForm({ ...form, keterangan: e.target.value })} rows={3} className={inputClass} />
            </label>
            {formError && <p className="text-xs font-semibold text-rose-600">{formError}</p>}
            <button type="submit" disabled={submitting} className="w-full min-h-[42px] rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-sm font-semibold cursor-pointer disabled:opacity-60">
              {submitting ? 'Menyimpan…' : 'Simpan Jadwal Pelatihan'}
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
  const reminders = useMemo(
    () => (canView ? jadwalPelatihanReminders(records, todayIso) : []),
    [canView, records, todayIso]
  );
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
                message: `Pelatihan "${d.agenda}" dijadwalkan ${formatJadwalTanggalId(d.tanggal)}, ${formatJadwalJam(d.jamMulai, d.jamSelesai)} di ${d.tempat} (H-${daysLeft}). Silakan buka menu Tata Kelola HSE > Pelatihan > Jadwal Pelatihan Setahun untuk melihat jadwalnya.`,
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
            {formatJadwalTanggalId(d?.tanggal || record.date)}{' '}
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> {formatJadwalJam(d?.jamMulai, d?.jamSelesai)}
            </span>{' '}
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" /> {d?.tempat ?? record.location}
            </span>
          </p>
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
