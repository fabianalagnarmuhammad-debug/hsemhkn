import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Download, GraduationCap, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { EmployeeCoveragePanel } from './EmployeeCoveragePanel';
import { HOSPITAL_HEALTH_UNITS } from '../data/occupationalHealthConfig';
import type { HseRecord, PelatihanPesertaPayload, SessionUser } from '../types/hse';
import { isFullAccess } from '../utils/authAccess';
import {
  EMPLOYEE_COVERAGE_SETTING_SUBCATEGORY,
  FIRE_TRAINING_COVERAGE_LABEL,
  PELATIHAN_PESERTA_SUBCATEGORY,
  clearFormDraftKey,
  downloadCsv,
  isPelatihanPesertaRecord,
  latestEmployeeCoverageSetting,
  loadFormDraft,
  pelatihanCoverageByYear,
  pelatihanJenisOf,
  saveFormDraft,
  totalKaryawanOf,
} from '../utils/employeeCoverage';
import {
  JADWAL_PELATIHAN_SEED_2026,
  isJadwalPelatihanRecord,
} from '../utils/jadwalPelatihan';
import type { ThemeMode } from '../utils/theme';

interface PelatihanCoverageSectionProps {
  /** Jenis pelatihan bawaan dropdown (pintu Proteksi Kebakaran: kebakaran). */
  defaultJenisPelatihan?: string;
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord?: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateRecord?: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
}

const DRAFT_KEY = 'mhkn_hse_pelatihan_peserta_draft_v1';

function emptyForm(
  jenisPelatihan: string = FIRE_TRAINING_COVERAGE_LABEL
): PelatihanPesertaPayload {
  return {
    namaKaryawan: '',
    unit: HOSPITAL_HEALTH_UNITS[0] ?? '',
    tanggalPelatihan: new Date().toISOString().slice(0, 10),
    jenisPelatihan,
    status: 'Sudah Mengikuti',
    keterangan: '',
  };
}

function formatDateId(iso?: string): string {
  if (!iso) return '-';
  const parsed = new Date(`${iso}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? iso
    : parsed.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

/**
 * Diagram pelatihan per tahun untuk tiap jenis pelatihan pada
 * tabel LIST TRAINING: dropdown di judul panel memilih jenis
 * dan tahunnya, diagram + tabel capaian + daftar peserta
 * mengikuti jenis dan tahun terpilih. Peserta diinput satu per satu per jenis; data lama
 * tanpa jenis terbaca sebagai Pelatihan Penanggulangan
 * Kebakaran. Jumlah karyawan memakai pengaturan yang sama
 * dengan MCU. Hanya HSE mengubah, HC melihat saja.
 */
export function PelatihanCoverageSection({
  defaultJenisPelatihan = FIRE_TRAINING_COVERAGE_LABEL,
  user,
  theme,
  records,
  onCreateRecord,
  onUpdateRecord,
  onDeleteRecord,
}: PelatihanCoverageSectionProps) {
  const isDark = theme === 'dark';
  const canEdit = isFullAccess(user.accessRole) && Boolean(onCreateRecord);
  const [yearFilter, setYearFilter] = useState<string>(String(new Date().getFullYear()));
  const [searchQuery, setSearchQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<HseRecord | null>(null);
  const [selectedJenis, setSelectedJenis] = useState(defaultJenisPelatihan);
  const [form, setForm] = useState<PelatihanPesertaPayload>(() =>
    emptyForm(defaultJenisPelatihan)
  );
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const pesertaRecords = useMemo(
    () =>
      records
        .filter(isPelatihanPesertaRecord)
        .sort(
          (a, b) =>
            (b.pelatihanPesertaData?.tanggalPelatihan || b.date).localeCompare(
              a.pelatihanPesertaData?.tanggalPelatihan || a.date
            ) || b.createdAt.localeCompare(a.createdAt)
        ),
    [records]
  );
  const jenisOptions = useMemo(() => {
    const seen = new Map<string, string>();
    const add = (nama?: string) => {
      const label = (nama ?? '').trim();
      if (label && !seen.has(label.toLowerCase()))
        seen.set(label.toLowerCase(), label);
    };
    add(FIRE_TRAINING_COVERAGE_LABEL);
    const overridden = new Set(
      records
        .map((rec) => rec.jadwalPelatihanData?.seedKey)
        .filter((key): key is string => Boolean(key))
    );
    for (const row of JADWAL_PELATIHAN_SEED_2026)
      if (!overridden.has(`2026-${row.no}`)) add(row.nama);
    for (const rec of records) {
      if (
        isJadwalPelatihanRecord(rec) &&
        !rec.jadwalPelatihanData?.seedDeleted
      )
        add(rec.jadwalPelatihanData?.agenda || rec.title);
      if (isPelatihanPesertaRecord(rec)) add(pelatihanJenisOf(rec));
    }
    add(selectedJenis);
    return Array.from(seen.values());
  }, [records, selectedJenis]);
  const totalKaryawan = useMemo(() => totalKaryawanOf(records), [records]);
  const coverageRows = useMemo(
    () => pelatihanCoverageByYear(records, totalKaryawan, selectedJenis),
    [records, totalKaryawan, selectedJenis]
  );
  const years = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const set = new Set<string>([
      '2025',
      '2026',
      String(currentYear),
      String(currentYear + 1),
      String(currentYear + 2),
      ...pesertaRecords
        .map((rec) =>
          (rec.pelatihanPesertaData?.tanggalPelatihan || rec.date || '').slice(0, 4)
        )
        .filter((y) => /^\d{4}$/.test(y)),
    ]);
    return Array.from(set).sort();
  }, [pesertaRecords]);
  const diagramRows = useMemo(() => {
    const row = coverageRows.find((r) => r.tahun === yearFilter);
    if (row) return [row];
    const total = totalKaryawan > 0 ? totalKaryawan : 0;
    return [
      {
        tahun: yearFilter,
        sudah: 0,
        belum: total,
        total,
        persenSudah: 0,
      },
    ];
  }, [coverageRows, yearFilter, totalKaryawan]);
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return pesertaRecords.filter((rec) => {
      if (pelatihanJenisOf(rec).toLowerCase() !== selectedJenis.toLowerCase())
        return false;
      const d = rec.pelatihanPesertaData;
      const tahun = (d?.tanggalPelatihan || rec.date || '').slice(0, 4);
      if (tahun !== yearFilter) return false;
      if (!q) return true;
      return [d?.namaKaryawan, d?.unit, d?.jenisPelatihan, d?.status, d?.keterangan, rec.code]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [pesertaRecords, yearFilter, searchQuery, selectedJenis]);

  useEffect(() => {
    if (formOpen && !editing) saveFormDraft(DRAFT_KEY, form);
  }, [form, formOpen, editing]);

  const openCreateModal = () => {
    if (!canEdit) return;
    setEditing(null);
    const draft = loadFormDraft<PelatihanPesertaPayload>(DRAFT_KEY);
    setForm(
      draft?.namaKaryawan?.trim()
        ? { ...emptyForm(selectedJenis), ...draft }
        : emptyForm(selectedJenis)
    );
    setFormError('');
    setFormOpen(true);
  };
  const openEditModal = (rec: HseRecord) => {
    if (!canEdit || !rec.pelatihanPesertaData) return;
    setEditing(rec);
    setForm({ ...emptyForm(selectedJenis), ...rec.pelatihanPesertaData });
    setFormError('');
    setFormOpen(true);
  };
  const exportCsv = () => {
    const slug = selectedJenis.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadCsv(`peserta-${slug}-${yearFilter}.csv`, [
      ['Nama Karyawan', 'Unit', 'Tanggal Pelatihan', 'Jenis Pelatihan', 'Status', 'Keterangan'],
      ...filtered.map((rec) => [
        rec.pelatihanPesertaData?.namaKaryawan ?? rec.title,
        rec.pelatihanPesertaData?.unit ?? rec.location,
        rec.pelatihanPesertaData?.tanggalPelatihan ?? rec.date,
        pelatihanJenisOf(rec),
        rec.pelatihanPesertaData?.status ?? '',
        rec.pelatihanPesertaData?.keterangan ?? '',
      ]),
    ]);
  };

  const saveTotalKaryawan = async (total: number) => {
    if (!onCreateRecord) throw new Error('Simpan jumlah karyawan belum tersedia.');
    const payload = {
      moduleId: 'pelatihan',
      subCategory: EMPLOYEE_COVERAGE_SETTING_SUBCATEGORY,
      title: 'Pengaturan Jumlah Karyawan',
      location: 'MHKN',
      date: new Date().toISOString().slice(0, 10),
      status: 'Selesai',
      pic: user.name,
      numericValue: total,
      numericUnit: 'Karyawan',
      employeeCoverageData: {
        totalKaryawan: total,
        updatedAt: new Date().toISOString(),
        updatedBy: user.name,
      },
    };
    const existing = latestEmployeeCoverageSetting(records);
    if (existing && onUpdateRecord) await onUpdateRecord(existing.id, payload);
    else await onCreateRecord(payload);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit || !onCreateRecord) return;
    if (
      !form.namaKaryawan.trim() ||
      !form.unit.trim() ||
      !form.tanggalPelatihan ||
      !form.jenisPelatihan.trim()
    ) {
      setFormError('Nama karyawan, unit, jenis, dan tanggal pelatihan wajib diisi.');
      return;
    }
    setSubmitting(true);
    setFormError('');
    const payload = {
      moduleId: 'pelatihan',
      subCategory: PELATIHAN_PESERTA_SUBCATEGORY,
      title: `Peserta Pelatihan — ${form.namaKaryawan.trim()}`,
      reportTitle: `${form.jenisPelatihan.trim()} — ${form.namaKaryawan.trim()}`,
      location: form.unit.trim(),
      date: form.tanggalPelatihan,
      status: form.status === 'Sudah Mengikuti' ? 'Selesai' : 'Perlu Tindak Lanjut',
      pic: user.name,
      notes: form.keterangan.trim() || undefined,
      pelatihanPesertaData: {
        ...form,
        namaKaryawan: form.namaKaryawan.trim(),
        unit: form.unit.trim(),
        jenisPelatihan: form.jenisPelatihan.trim(),
      },
    };
    try {
      if (editing && onUpdateRecord) await onUpdateRecord(editing.id, payload);
      else await onCreateRecord(payload);
      clearFormDraftKey(DRAFT_KEY);
      setFormOpen(false);
      setEditing(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan peserta pelatihan.');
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
    <div className="space-y-4">
      <EmployeeCoveragePanel
        title="Diagram Pelatihan per Tahun"
        variant="donut"
        headerExtra={
          <>
          <label className="text-[11px] font-semibold">
            Jenis Pelatihan
            <select
              aria-label="Pilih jenis pelatihan untuk diagram"
              value={selectedJenis}
              onChange={(e) => setSelectedJenis(e.target.value)}
              className="ml-2 min-h-[40px] max-w-[min(70vw,420px)] rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2 text-sm"
            >
              {jenisOptions.map((jenis) => (
                <option key={jenis} value={jenis}>
                  {jenis}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[11px] font-semibold">
            Tahun
            <select
              aria-label="Pilih tahun untuk diagram pelatihan"
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="ml-2 min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2 text-sm"
            >
              {years.map((year) => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
          </label>
          </>
        }
        sudahLabel="Sudah Mengikuti"
        belumLabel="Belum Mengikuti"
        rows={diagramRows}
        totalKaryawan={totalKaryawan}
        canEditTotal={canEdit}
        onSaveTotal={saveTotalKaryawan}
        isDark={isDark}
      />
      <section
        className={`rounded-2xl border p-4 space-y-3 ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/80 shadow-xs'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <GraduationCap className="w-4 h-4 text-[#0054A6]" />
          <h3 className="text-sm font-bold mr-auto">
            Peserta {selectedJenis} (satu per satu)
          </h3>
          <label className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              aria-label="Cari peserta pelatihan"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama / unit"
              className="min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent pl-8 pr-3 text-sm"
            />
          </label>
          <button type="button" onClick={exportCsv} className="min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <Download className="w-3.5 h-3.5" /> Export Peserta Pelatihan
          </button>
          {canEdit && (
            <button type="button" onClick={openCreateModal} className="min-h-[40px] px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
              <Plus className="w-4 h-4" /> Input Peserta Pelatihan
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs min-w-[640px]">
            <thead>
              <tr className="text-left text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-3">Nama Karyawan</th>
                <th className="py-2 pr-3">Unit</th>
                <th className="py-2 pr-3">Tanggal Pelatihan</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Keterangan</th>
                {canEdit && <th className="py-2">Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((rec) => (
                <tr key={rec.id} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="py-2 pr-3 font-semibold">{rec.pelatihanPesertaData?.namaKaryawan ?? rec.title}</td>
                  <td className="py-2 pr-3">{rec.pelatihanPesertaData?.unit ?? rec.location}</td>
                  <td className="py-2 pr-3 whitespace-nowrap">{formatDateId(rec.pelatihanPesertaData?.tanggalPelatihan)}</td>
                  <td className="py-2 pr-3">{rec.pelatihanPesertaData?.status ?? '-'}</td>
                  <td className="py-2 pr-3">{rec.pelatihanPesertaData?.keterangan || '-'}</td>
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
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={6} className="py-6 text-center text-slate-500">Belum ada peserta pelatihan pada filter ini.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {formOpen && canEdit && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-3" role="dialog" aria-label="Formulir peserta pelatihan">
          <form onSubmit={handleSubmit} className={`w-full max-w-lg rounded-2xl p-5 space-y-3 max-h-[92vh] overflow-y-auto ${isDark ? 'bg-slate-900' : 'bg-white'}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">{editing ? 'Edit Peserta Pelatihan' : 'Input Peserta Pelatihan'}</h3>
              <button type="button" aria-label="Tutup formulir" onClick={() => setFormOpen(false)} className="p-1 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-[11px] text-slate-500">
              Isian tersimpan otomatis sebagai draf di perangkat ini.
            </p>
            <label className="block text-[11px] font-semibold">Jenis Pelatihan
              <select
                value={form.jenisPelatihan}
                onChange={(e) => setForm({ ...form, jenisPelatihan: e.target.value })}
                className={inputClass}
              >
                {jenisOptions.map((jenis) => (
                  <option key={jenis} value={jenis}>
                    {jenis}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-[11px] font-semibold">Nama Karyawan
              <input required value={form.namaKaryawan} onChange={(e) => setForm({ ...form, namaKaryawan: e.target.value })} className={inputClass} />
            </label>
            <label className="block text-[11px] font-semibold">Unit
              <input required list="pelatihan-peserta-units" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className={inputClass} />
              <datalist id="pelatihan-peserta-units">
                {HOSPITAL_HEALTH_UNITS.map((unit) => <option key={unit} value={unit} />)}
              </datalist>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-[11px] font-semibold">Tanggal Pelatihan
                <input type="date" required value={form.tanggalPelatihan} onChange={(e) => setForm({ ...form, tanggalPelatihan: e.target.value })} className={inputClass} />
              </label>
              <label className="block text-[11px] font-semibold">Status
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as PelatihanPesertaPayload['status'] })} className={inputClass}>
                  <option value="Sudah Mengikuti">Sudah Mengikuti</option>
                  <option value="Belum Mengikuti">Belum Mengikuti</option>
                </select>
              </label>
            </div>
            <label className="block text-[11px] font-semibold">Keterangan
              <textarea value={form.keterangan} onChange={(e) => setForm({ ...form, keterangan: e.target.value })} rows={3} className={inputClass} />
            </label>
            {formError && <p className="text-xs font-semibold text-rose-600">{formError}</p>}
            <button type="submit" disabled={submitting} className="w-full min-h-[42px] rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-sm font-semibold cursor-pointer disabled:opacity-60">
              {submitting ? 'Menyimpan…' : 'Simpan Peserta Pelatihan'}
            </button>
          </form>
        </div>
      )}
      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        itemName={deleteTarget?.pelatihanPesertaData?.namaKaryawan ?? deleteTarget?.title ?? ''}
        itemDetail={deleteTarget?.code}
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
