import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import { Download, Pencil, Plus, Search, Stethoscope, Trash2, X } from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { EmployeeCoveragePanel } from './EmployeeCoveragePanel';
import { HOSPITAL_HEALTH_UNITS } from '../data/occupationalHealthConfig';
import type {
  HseRecord,
  MonitoringMcuHasil,
  MonitoringMcuPayload,
  SessionUser,
} from '../types/hse';
import { canViewMonitoringMcu, isFullAccess } from '../utils/authAccess';
import {
  EMPLOYEE_COVERAGE_SETTING_SUBCATEGORY,
  MONITORING_MCU_SUBCATEGORY,
  clearFormDraftKey,
  downloadCsv,
  isMonitoringMcuRecord,
  latestEmployeeCoverageSetting,
  loadFormDraft,
  mcuCoverageByYear,
  saveFormDraft,
  totalKaryawanOf,
} from '../utils/employeeCoverage';
import type { ThemeMode } from '../utils/theme';

export interface MonitoringMcuHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface MonitoringMcuSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  /** Semua record (termasuk pengaturan jumlah karyawan). */
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateRecord?: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
}

const HASIL_OPTIONS: MonitoringMcuHasil[] = [
  'Fit',
  'Fit dengan Catatan',
  'Tidak Fit',
  'Menunggu Hasil',
  'Belum MCU',
];
const DRAFT_KEY = 'mhkn_hse_monitoring_mcu_draft_v1';

function emptyForm(): MonitoringMcuPayload {
  return {
    namaKaryawan: '',
    unit: HOSPITAL_HEALTH_UNITS[0] ?? '',
    tanggalMcu: new Date().toISOString().slice(0, 10),
    hasilStatus: 'Fit',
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
 * Monitoring MCU per karyawan (Kesehatan Kerja no. 5).
 * MCU dilakukan setahun sekali. Hanya HSE (Fabian/Unit HSE) dan
 * HC yang boleh melihat; HC hanya melihat + ekspor, input/edit/
 * hapus hanya Fabian/Unit HSE. Data kesehatan ini tidak
 * ditampilkan di dashboard umum.
 */
export const MonitoringMcuSection = forwardRef<MonitoringMcuHandle, MonitoringMcuSectionProps>(
  function MonitoringMcuSection(
    { user, theme, records, onCreateRecord, onUpdateRecord, onDeleteRecord },
    ref
  ) {
    const isDark = theme === 'dark';
    const canView = canViewMonitoringMcu(user.accessRole);
    const canEdit = isFullAccess(user.accessRole);
    const [yearFilter, setYearFilter] = useState<string>(String(new Date().getFullYear()));
    const [searchQuery, setSearchQuery] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<HseRecord | null>(null);
    const [form, setForm] = useState<MonitoringMcuPayload>(emptyForm);
    const [formError, setFormError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
    const [deleting, setDeleting] = useState(false);

    const mcuRecords = useMemo(
      () =>
        records
          .filter(isMonitoringMcuRecord)
          .sort(
            (a, b) =>
              (b.monitoringMcuData?.tanggalMcu || b.date).localeCompare(
                a.monitoringMcuData?.tanggalMcu || a.date
              ) || b.createdAt.localeCompare(a.createdAt)
          ),
      [records]
    );
    const totalKaryawan = useMemo(() => totalKaryawanOf(records), [records]);
    const coverageRows = useMemo(
      () => mcuCoverageByYear(records, totalKaryawan),
      [records, totalKaryawan]
    );
    const years = useMemo(() => {
      const set = new Set(coverageRows.map((row) => row.tahun));
      set.add(String(new Date().getFullYear()));
      return Array.from(set).sort();
    }, [coverageRows]);
    const filtered = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return mcuRecords.filter((rec) => {
        const d = rec.monitoringMcuData;
        const tahun = (d?.tanggalMcu || rec.date || '').slice(0, 4);
        if (yearFilter !== 'SEMUA' && tahun !== yearFilter) return false;
        if (!q) return true;
        return [d?.namaKaryawan, d?.unit, d?.hasilStatus, d?.keterangan, rec.code]
          .join(' ')
          .toLowerCase()
          .includes(q);
      });
    }, [mcuRecords, yearFilter, searchQuery]);

    // Autosave draf formulir baru (belum tersimpan tidak hilang).
    useEffect(() => {
      if (formOpen && !editing) saveFormDraft(DRAFT_KEY, form);
    }, [form, formOpen, editing]);

    const openCreateModal = () => {
      if (!canEdit) return;
      setEditing(null);
      setForm(loadFormDraft<MonitoringMcuPayload>(DRAFT_KEY) ?? emptyForm());
      setFormError('');
      setFormOpen(true);
    };
    const openEditModal = (rec: HseRecord) => {
      if (!canEdit || !rec.monitoringMcuData) return;
      setEditing(rec);
      setForm({ ...emptyForm(), ...rec.monitoringMcuData });
      setFormError('');
      setFormOpen(true);
    };
    const exportCsv = () => {
      downloadCsv(`monitoring-mcu-${yearFilter}.csv`, [
        ['Nama Karyawan', 'Unit', 'Tanggal MCU', 'Hasil/Status', 'Keterangan'],
        ...filtered.map((rec) => [
          rec.monitoringMcuData?.namaKaryawan ?? rec.title,
          rec.monitoringMcuData?.unit ?? rec.location,
          rec.monitoringMcuData?.tanggalMcu ?? rec.date,
          rec.monitoringMcuData?.hasilStatus ?? '',
          rec.monitoringMcuData?.keterangan ?? '',
        ]),
      ]);
    };
    useImperativeHandle(ref, () => ({ openCreateModal, openExportReport: exportCsv }));

    const saveTotalKaryawan = async (total: number) => {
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
      if (!canEdit) return;
      if (!form.namaKaryawan.trim() || !form.unit.trim()) {
        setFormError('Nama karyawan dan unit wajib diisi.');
        return;
      }
      if (form.hasilStatus !== 'Belum MCU' && !form.tanggalMcu) {
        setFormError('Tanggal MCU wajib diisi bila karyawan sudah MCU.');
        return;
      }
      setSubmitting(true);
      setFormError('');
      const payload = {
        moduleId: 'k3_kesehatan_kerja',
        subCategory: MONITORING_MCU_SUBCATEGORY,
        title: `Monitoring MCU — ${form.namaKaryawan.trim()}`,
        reportTitle: `Monitoring MCU ${form.namaKaryawan.trim()} (${form.unit.trim()})`,
        location: form.unit.trim(),
        date: form.tanggalMcu || new Date().toISOString().slice(0, 10),
        status: form.hasilStatus === 'Belum MCU' ? 'Perlu Tindak Lanjut' : 'Selesai',
        pic: user.name,
        notes: form.keterangan.trim() || undefined,
        monitoringMcuData: { ...form, namaKaryawan: form.namaKaryawan.trim(), unit: form.unit.trim() },
      };
      try {
        if (editing && onUpdateRecord) await onUpdateRecord(editing.id, payload);
        else await onCreateRecord(payload);
        clearFormDraftKey(DRAFT_KEY);
        setFormOpen(false);
        setEditing(null);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan Monitoring MCU.');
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

    if (!canView) {
      return (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 p-5 text-sm">
          Monitoring MCU hanya dapat dilihat oleh HSE dan HC.
        </section>
      );
    }

    const inputClass =
      'mt-1 block w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 text-sm';

    return (
      <div className="space-y-4">
        <EmployeeCoveragePanel
          title="Diagram Monitoring MCU per Tahun (MCU setahun sekali)"
          sudahLabel="Sudah MCU"
          belumLabel="Belum MCU"
          rows={coverageRows}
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
            <Stethoscope className="w-4 h-4 text-rose-600" />
            <h3 className="text-sm font-bold mr-auto">Hasil Monitoring MCU Karyawan</h3>
            <label className="text-[11px] font-semibold">
              Filter Tahun
              <select
                aria-label="Filter tahun Monitoring MCU"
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
                aria-label="Cari karyawan Monitoring MCU"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama / unit"
                className="min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent pl-8 pr-3 text-sm"
              />
            </label>
            <button type="button" onClick={exportCsv} className="min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
              <Download className="w-3.5 h-3.5" /> Export Monitoring MCU
            </button>
            {canEdit && (
              <button type="button" onClick={openCreateModal} className="min-h-[40px] px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <Plus className="w-4 h-4" /> Input Monitoring MCU
              </button>
            )}
          </div>
          {!canEdit && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Akun HC hanya melihat dan mengekspor Monitoring MCU; input dan edit dilakukan HSE.
            </p>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-xs min-w-[640px]">
              <thead>
                <tr className="text-left text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3">Nama Karyawan</th>
                  <th className="py-2 pr-3">Unit</th>
                  <th className="py-2 pr-3">Tanggal MCU</th>
                  <th className="py-2 pr-3">Hasil/Status</th>
                  <th className="py-2 pr-3">Keterangan</th>
                  {canEdit && <th className="py-2">Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.map((rec) => (
                  <tr key={rec.id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="py-2 pr-3 font-semibold">{rec.monitoringMcuData?.namaKaryawan ?? rec.title}</td>
                    <td className="py-2 pr-3">{rec.monitoringMcuData?.unit ?? rec.location}</td>
                    <td className="py-2 pr-3 whitespace-nowrap">{formatDateId(rec.monitoringMcuData?.tanggalMcu)}</td>
                    <td className="py-2 pr-3">{rec.monitoringMcuData?.hasilStatus ?? '-'}</td>
                    <td className="py-2 pr-3">{rec.monitoringMcuData?.keterangan || '-'}</td>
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
                  <tr><td colSpan={6} className="py-6 text-center text-slate-500">Belum ada data Monitoring MCU pada filter ini.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {formOpen && canEdit && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-3" role="dialog" aria-label="Formulir Monitoring MCU">
            <form onSubmit={handleSubmit} className={`w-full max-w-lg rounded-2xl p-5 space-y-3 max-h-[92vh] overflow-y-auto ${isDark ? 'bg-slate-900' : 'bg-white'}`}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">{editing ? 'Edit Monitoring MCU' : 'Input Monitoring MCU'}</h3>
                <button type="button" aria-label="Tutup formulir" onClick={() => setFormOpen(false)} className="p-1 cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
              <p className="text-[11px] text-slate-500">Isian tersimpan otomatis sebagai draf di perangkat ini.</p>
              <label className="block text-[11px] font-semibold">Nama Karyawan
                <input required value={form.namaKaryawan} onChange={(e) => setForm({ ...form, namaKaryawan: e.target.value })} className={inputClass} />
              </label>
              <label className="block text-[11px] font-semibold">Unit
                <input required list="monitoring-mcu-units" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className={inputClass} />
                <datalist id="monitoring-mcu-units">
                  {HOSPITAL_HEALTH_UNITS.map((unit) => <option key={unit} value={unit} />)}
                </datalist>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-[11px] font-semibold">Tanggal MCU
                  <input type="date" value={form.tanggalMcu} onChange={(e) => setForm({ ...form, tanggalMcu: e.target.value })} className={inputClass} />
                </label>
                <label className="block text-[11px] font-semibold">Hasil/Status
                  <select value={form.hasilStatus} onChange={(e) => setForm({ ...form, hasilStatus: e.target.value as MonitoringMcuHasil })} className={inputClass}>
                    {HASIL_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
                  </select>
                </label>
              </div>
              <label className="block text-[11px] font-semibold">Keterangan
                <textarea value={form.keterangan} onChange={(e) => setForm({ ...form, keterangan: e.target.value })} rows={3} className={inputClass} />
              </label>
              {formError && <p className="text-xs font-semibold text-rose-600">{formError}</p>}
              <button type="submit" disabled={submitting} className="w-full min-h-[42px] rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60">
                {submitting ? 'Menyimpan…' : 'Simpan Monitoring MCU'}
              </button>
            </form>
          </div>
        )}
        <ConfirmDeleteModal
          open={Boolean(deleteTarget)}
          itemName={deleteTarget?.monitoringMcuData?.namaKaryawan ?? deleteTarget?.title ?? ''}
          itemDetail={deleteTarget?.code}
          deleting={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
        />
      </div>
    );
  }
);
