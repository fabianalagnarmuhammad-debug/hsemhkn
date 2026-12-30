import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { PengisiSignerField } from './PengisiSignerField';
import {
  initialPengisiSigner,
  normalizePengisiSigner,
  validatePengisiSigner,
} from '../utils/pengisiSigner';
import type { PengisiSigner } from '../types/hse';
import { Camera, Download, Eye, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { ChecklistDocumentationPhotos } from './ChecklistDocumentationPhotos';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { JadwalPengujianSection } from './JadwalPengujianSection';
import {
  PENGUJIAN_MCFA_SEED_KEY,
  PENGUJIAN_MCFA_SUBCATEGORY,
  emptyMcfaPengujianItems,
  mcfaDesember2026Seed,
} from '../data/mcfaPengujianConfig';
import type {
  ChecklistDocumentationPhoto,
  HseRecord,
  McfaPengujianItem,
  McfaPengujianPayload,
  SessionUser,
} from '../types/hse';
import { isFullAccess } from '../utils/authAccess';
import {
  clearFormDraftKey,
  downloadCsv,
  loadFormDraft,
  saveFormDraft,
} from '../utils/employeeCoverage';
import type { ThemeMode } from '../utils/theme';

export interface PengujianMcfaHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface PengujianMcfaSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateRecord: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord: (recordId: string) => Promise<void>;
}

const DRAFT_KEY = 'mhkn_hse_pengujian_mcfa_draft_v1';
const SEED_DONE_KEY = 'mhkn_hse_pengujian_mcfa_seed_v1';
const MAX_PHOTO_BYTES = 3 * 1024 * 1024;

export function isPengujianMcfaRecord(rec: Partial<HseRecord>): boolean {
  return (
    rec.mcfaPengujianData != null ||
    rec.subCategory === PENGUJIAN_MCFA_SUBCATEGORY
  );
}

function emptyPayload(): McfaPengujianPayload {
  const now = new Date();
  return {
    periode: now.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }),
    tanggalPengujian: now.toISOString().slice(0, 10),
    gedung: 'Gedung MHKN',
    items: emptyMcfaPengujianItems(),
    catatanUmum: '',
  };
}

function formatDateId(iso?: string): string {
  if (!iso) return '-';
  const parsed = new Date(`${iso}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? iso
    : parsed.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

function exportRecordCsv(rec: HseRecord): void {
  const data = rec.mcfaPengujianData;
  if (!data) return;
  const rows: string[][] = [
    ['GEDUNG MHKN'],
    ['PEMERIKSAAN DAN PENGUJIAN MCFA'],
    [`Periode: ${data.periode}`, `Tanggal Pengujian: ${data.tanggalPengujian}`],
    [],
  ];
  let currentGroup = '';
  for (const item of data.items) {
    if (item.kelompok !== currentGroup) {
      currentGroup = item.kelompok;
      rows.push([currentGroup.toUpperCase()]);
      rows.push([
        'No',
        'Item Pemeriksaan',
        'Ya/Tidak',
        'Keterangan',
        'Metode Pengujian',
        'Tindak Lanjut',
        'Dokumentasi',
        'Due Date',
        'PIC',
      ]);
    }
    // CSV tidak bisa memuat gambar: sel Dokumentasi berisi teks
    // ditambah ringkasan jumlah/nama foto per item.
    const itemPhotos = item.dokumentasiPhotos ?? [];
    const dokumentasiCell = [
      item.dokumentasi,
      itemPhotos.length > 0
        ? `Foto: ${itemPhotos.length} berkas (${itemPhotos
            .map((photo) => photo.fileName || 'foto')
            .join(', ')})`
        : '',
    ]
      .filter(Boolean)
      .join('\n');
    rows.push([
      String(item.no),
      item.item,
      item.yaTidak,
      item.keterangan,
      item.metodePengujian,
      item.tindakLanjut,
      dokumentasiCell,
      item.dueDate,
      item.pic,
    ]);
  }
  downloadCsv(
    `pengujian-mcfa-${data.periode.toLowerCase().replace(/\s+/g, '-')}.csv`,
    rows
  );
}

/**
 * Pengujian MCFA (Proteksi Kebakaran Aktif) — bukan checklist.
 * Form mengikuti Pemeriksaan dan Pengujian MCFA Gedung MHKN:
 * 8 kelompok, 24 item, kolom Item, Ya/Tidak, Keterangan, Metode
 * Pengujian, Tindak Lanjut, Dokumentasi, Due Date, PIC.
 * Berita Acara MCFA lama tetap terpisah (McfaBeritaAcaraSection)
 * dan tidak diubah oleh bagian ini.
 */
export const PengujianMcfaSection = forwardRef<PengujianMcfaHandle, PengujianMcfaSectionProps>(
  function PengujianMcfaSection(
    { user, theme, records, onCreateRecord, onUpdateRecord, onDeleteRecord },
    ref
  ) {
    const isDark = theme === 'dark';
    const canEdit = isFullAccess(user.accessRole);
    const [searchQuery, setSearchQuery] = useState('');
    const [yearFilter, setYearFilter] = useState('SEMUA');
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<HseRecord | null>(null);
    const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
    const [form, setForm] = useState<McfaPengujianPayload>(emptyPayload);
    const [photos, setPhotos] = useState<ChecklistDocumentationPhoto[]>([]);
    const [formError, setFormError] = useState('');
  const [pengisi, setPengisi] = useState<PengisiSigner>(() => initialPengisiSigner(user));
    const [submitting, setSubmitting] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
    const [deleting, setDeleting] = useState(false);
    const seedAttempted = useRef(false);
    const photoInputRef = useRef<HTMLInputElement | null>(null);

    const mcfaRecords = useMemo(
      () =>
        records
          .filter(isPengujianMcfaRecord)
          .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
      [records]
    );
    const years = useMemo(
      () =>
        Array.from(new Set(mcfaRecords.map((r) => r.date.slice(0, 4)).filter(Boolean))).sort(),
      [mcfaRecords]
    );
    const filtered = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return mcfaRecords.filter((rec) => {
        if (yearFilter !== 'SEMUA' && !rec.date.startsWith(yearFilter)) return false;
        if (!q) return true;
        return [rec.code, rec.title, rec.mcfaPengujianData?.periode, rec.pic]
          .join(' ')
          .toLowerCase()
          .includes(q);
      });
    }, [mcfaRecords, yearFilter, searchQuery]);

    // Data pertama Desember 2026: dimasukkan sekali saja, hanya
    // bila belum ada Pengujian MCFA sama sekali di perangkat/
    // spreadsheet dan penanda seed belum ada. Tidak menimpa data
    // pengguna; sesudah seed masuk, penanda mencegah pengulangan
    // walau data itu kelak dihapus pengguna.
    useEffect(() => {
      if (seedAttempted.current || !canEdit) return;
      if (mcfaRecords.length > 0) return;
      try {
        if (window.localStorage.getItem(SEED_DONE_KEY)) return;
      } catch {
        return;
      }
      seedAttempted.current = true;
      const seed = mcfaDesember2026Seed();
      void onCreateRecord({
        moduleId: 'k3_proteksi_kebakaran',
        subCategory: PENGUJIAN_MCFA_SUBCATEGORY,
        title: `Pengujian MCFA — ${seed.periode}`,
        reportTitle: `Pemeriksaan dan Pengujian MCFA Gedung MHKN — ${seed.periode}`,
        location: seed.gedung,
        date: seed.tanggalPengujian,
        status: 'Selesai',
        pic: user.name,
        notes: seed.catatanUmum,
        mcfaPengujianData: seed,
      })
        .then(() => {
          try {
            window.localStorage.setItem(
              SEED_DONE_KEY,
              `${PENGUJIAN_MCFA_SEED_KEY}:${new Date().toISOString()}`
            );
          } catch {
            // Penanda gagal: keberadaan record seed tetap mencegah ganda.
          }
        })
        .catch(() => {
          seedAttempted.current = false;
        });
    }, [canEdit, mcfaRecords.length, onCreateRecord, user.name]);

    // Draf otomatis tanpa dataUrl foto per item (kuota localStorage);
    // teks isian tetap tersimpan, foto yang belum disimpan perlu
    // dipilih ulang bila keluar tiba-tiba — sama seperti foto
    // dokumentasi checklist lain.
    useEffect(() => {
      if (formOpen && !editing) {
        saveFormDraft(DRAFT_KEY, {
          ...form,
          items: form.items.map((item) => ({ ...item, dokumentasiPhotos: [] })),
        });
      }
    }, [form, formOpen, editing]);

    const openCreateModal = () => {
      if (!canEdit) return;
      setEditing(null);
      setPhotos([]);
      setForm(loadFormDraft<McfaPengujianPayload>(DRAFT_KEY) ?? emptyPayload());
      setFormError('');
      setFormOpen(true);
    };
    const openEditModal = (rec: HseRecord) => {
      if (!canEdit || !rec.mcfaPengujianData) return;
      setEditing(rec);
      setPengisi(initialPengisiSigner(user, rec.pengisi));
      setPhotos(rec.documentationPhotos ?? []);
      setForm({ ...emptyPayload(), ...rec.mcfaPengujianData });
      setFormError('');
      setFormOpen(true);
    };
    const openExportReport = () => {
      const target = inspectRecord ?? filtered[0];
      if (target) exportRecordCsv(target);
    };
    useImperativeHandle(ref, () => ({ openCreateModal, openExportReport }));

    const setItem = (id: string, patch: Partial<McfaPengujianItem>) =>
      setForm((prev) => ({
        ...prev,
        items: prev.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      }));

    const handlePhotos = (files: FileList | null) => {
      if (!files) return;
      Array.from(files).slice(0, 6).forEach((file) => {
        if (file.size > MAX_PHOTO_BYTES) {
          setFormError('Foto dokumentasi maksimal 3 MB per berkas.');
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            setPhotos((prev) =>
              [
                ...prev,
                {
                  id: `mcfa-foto-${Date.now()}-${prev.length}`,
                  fileName: file.name,
                  dataUrl: reader.result as string,
                  uploadedAt: new Date().toISOString(),
                },
              ].slice(0, 6)
            );
          }
        };
        reader.readAsDataURL(file);
      });
    };

    const handleSubmit = async (e: FormEvent) => {
      e.preventDefault();
      if (!canEdit) return;
      if (!form.periode.trim() || !form.tanggalPengujian) {
        setFormError('Periode dan tanggal pengujian wajib diisi.');
        return;
      }
      const pengisiError = validatePengisiSigner(pengisi, user);
      if (pengisiError) {
        setFormError(pengisiError);
        return;
      }
      setSubmitting(true);
      setFormError('');
      const payload = {
        moduleId: 'k3_proteksi_kebakaran',
        subCategory: PENGUJIAN_MCFA_SUBCATEGORY,
        title: `Pengujian MCFA — ${form.periode.trim()}`,
        reportTitle: `Pemeriksaan dan Pengujian MCFA Gedung MHKN — ${form.periode.trim()}`,
        location: form.gedung.trim() || 'Gedung MHKN',
        date: form.tanggalPengujian,
        status: form.items.some((item) => item.yaTidak === 'Tidak')
          ? 'Perlu Tindak Lanjut'
          : 'Selesai',
        pic: user.name,
        notes: form.catatanUmum?.trim() || undefined,
        documentationPhotos: photos.length > 0 ? photos : undefined,
        pengisi: normalizePengisiSigner(pengisi, user),
        mcfaPengujianData: form,
      };
      try {
        if (editing) await onUpdateRecord(editing.id, payload);
        else await onCreateRecord(payload);
        clearFormDraftKey(DRAFT_KEY);
        setFormOpen(false);
        setEditing(null);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan Pengujian MCFA.');
      } finally {
        setSubmitting(false);
      }
    };

    const handleConfirmDelete = async () => {
      if (!deleteTarget || !canEdit) return;
      setDeleting(true);
      try {
        await onDeleteRecord(deleteTarget.id);
        if (inspectRecord?.id === deleteTarget.id) setInspectRecord(null);
        setDeleteTarget(null);
      } finally {
        setDeleting(false);
      }
    };

    const inputClass =
      'block w-full min-h-[36px] rounded-md border border-slate-300 dark:border-slate-700 bg-transparent px-2 text-xs';
    const cardClass = `rounded-2xl border p-4 space-y-3 ${
      isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/80 shadow-xs'
    }`;

    const renderItemsTable = (items: McfaPengujianItem[], editable: boolean) => {
      const map = new Map<string, McfaPengujianItem[]>();
      for (const item of items) {
        if (!map.has(item.kelompok)) map.set(item.kelompok, []);
        map.get(item.kelompok)!.push(item);
      }
      return Array.from(map.entries()).map(([kelompok, groupItems]) => (
        <div key={kelompok} className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wide text-[#0054A6] dark:text-sky-300">
            {kelompok}
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-xs min-w-[1040px]">
              <thead>
                <tr className="text-left text-slate-500 dark:text-slate-400">
                  <th className="py-1.5 pr-2 w-8">No</th>
                  <th className="py-1.5 pr-2 min-w-[180px]">Item Pemeriksaan</th>
                  <th className="py-1.5 pr-2 w-24">Ya/Tidak</th>
                  <th className="py-1.5 pr-2 min-w-[160px]">Keterangan</th>
                  <th className="py-1.5 pr-2 min-w-[160px]">Metode Pengujian</th>
                  <th className="py-1.5 pr-2 min-w-[160px]">Tindak Lanjut</th>
                  <th className="py-1.5 pr-2 min-w-[190px]">Dokumentasi</th>
                  <th className="py-1.5 pr-2 w-32">Due Date</th>
                  <th className="py-1.5 w-28">PIC</th>
                </tr>
              </thead>
              <tbody>
                {groupItems.map((item) => (
                  <tr key={item.id} className="border-t border-slate-100 dark:border-slate-800 align-top">
                    <td className="py-2 pr-2">{item.no}</td>
                    <td className="py-2 pr-2 font-medium">{item.item}</td>
                    {editable ? (
                      <>
                        <td className="py-1.5 pr-2">
                          <select aria-label={`Ya/Tidak ${item.item}`} value={item.yaTidak} onChange={(e) => setItem(item.id, { yaTidak: e.target.value as McfaPengujianItem['yaTidak'] })} className={inputClass}>
                            <option value="">-</option>
                            <option value="Ya">Ya</option>
                            <option value="Tidak">Tidak</option>
                          </select>
                        </td>
                        <td className="py-1.5 pr-2"><textarea aria-label={`Keterangan ${item.item}`} value={item.keterangan} onChange={(e) => setItem(item.id, { keterangan: e.target.value })} rows={3} className={inputClass} /></td>
                        <td className="py-1.5 pr-2"><textarea aria-label={`Metode Pengujian ${item.item}`} value={item.metodePengujian} onChange={(e) => setItem(item.id, { metodePengujian: e.target.value })} rows={3} className={inputClass} /></td>
                        <td className="py-1.5 pr-2"><textarea aria-label={`Tindak Lanjut ${item.item}`} value={item.tindakLanjut} onChange={(e) => setItem(item.id, { tindakLanjut: e.target.value })} rows={3} className={inputClass} /></td>
                        <td className="py-1.5 pr-2">
                          <textarea aria-label={`Dokumentasi ${item.item}`} value={item.dokumentasi} onChange={(e) => setItem(item.id, { dokumentasi: e.target.value })} rows={3} className={inputClass} />
                          <div className="mt-1.5">
                            <ChecklistDocumentationPhotos
                              compact
                              maxPhotos={3}
                              label={`Foto Dokumentasi ${item.item}`}
                              photos={item.dokumentasiPhotos ?? []}
                              onChange={(dokumentasiPhotos) => setItem(item.id, { dokumentasiPhotos })}
                            />
                          </div>
                        </td>
                        <td className="py-1.5 pr-2"><input type="date" aria-label={`Due Date ${item.item}`} value={item.dueDate} onChange={(e) => setItem(item.id, { dueDate: e.target.value })} className={inputClass} /></td>
                        <td className="py-1.5"><input aria-label={`PIC ${item.item}`} value={item.pic} onChange={(e) => setItem(item.id, { pic: e.target.value })} className={inputClass} /></td>
                      </>
                    ) : (
                      <>
                        <td className="py-2 pr-2 font-bold">{item.yaTidak || '-'}</td>
                        <td className="py-2 pr-2 whitespace-pre-line">{item.keterangan || '-'}</td>
                        <td className="py-2 pr-2 whitespace-pre-line">{item.metodePengujian || '-'}</td>
                        <td className="py-2 pr-2 whitespace-pre-line">{item.tindakLanjut || '-'}</td>
                        <td className="py-2 pr-2">
                          <span className="whitespace-pre-line">{item.dokumentasi || '-'}</span>
                          {(item.dokumentasiPhotos ?? []).length > 0 && (
                            <span className="mt-1.5 grid grid-cols-2 gap-1.5">
                              {(item.dokumentasiPhotos ?? []).map((photo, photoIdx) => (
                                <figure
                                  key={photo.id || photoIdx}
                                  className="overflow-hidden rounded-md border border-slate-200 dark:border-slate-700"
                                >
                                  <img
                                    src={photo.dataUrl}
                                    alt={`Foto dokumentasi ${item.item} ${photoIdx + 1}`}
                                    className="h-16 w-full object-cover"
                                  />
                                  <figcaption className="px-1.5 py-0.5 text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                    {photo.fileName || 'Foto dokumentasi'}
                                  </figcaption>
                                </figure>
                              ))}
                            </span>
                          )}
                        </td>
                        <td className="py-2 pr-2 whitespace-nowrap">{formatDateId(item.dueDate)}</td>
                        <td className="py-2">{item.pic || '-'}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ));
    };

    return (
      <div className="space-y-4">
        <JadwalPengujianSection
          jenis="mcfa"
          user={user}
          theme={theme}
          records={records}
          onCreateRecord={onCreateRecord}
          onUpdateRecord={onUpdateRecord}
          onDeleteRecord={onDeleteRecord}
        />
        <section className={cardClass}>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold mr-auto">
              Pengujian MCFA — Pemeriksaan dan Pengujian MCFA Gedung MHKN
            </h3>
            <label className="text-[11px] font-semibold">
              Filter Tahun
              <select aria-label="Filter tahun Pengujian MCFA" value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} className="ml-2 min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2 text-sm">
                <option value="SEMUA">Semua Tahun</option>
                {years.map((year) => <option key={year} value={year}>{year}</option>)}
              </select>
            </label>
            <label className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input aria-label="Cari Pengujian MCFA" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Cari periode" className="min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent pl-8 pr-3 text-sm" />
            </label>
            {canEdit && (
              <button type="button" onClick={openCreateModal} className="min-h-[40px] px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <Plus className="w-4 h-4" /> Input Pengujian MCFA
              </button>
            )}
          </div>
          <div className="space-y-2 sm:hidden">
            {filtered.map((rec) => {
              const items = rec.mcfaPengujianData?.items ?? [];
              return (
                <div key={rec.id} className="rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-3 space-y-2">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <p className="text-xs font-bold">{rec.mcfaPengujianData?.periode ?? rec.title}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{formatDateId(rec.mcfaPengujianData?.tanggalPengujian ?? rec.date)}</p>
                  </div>
                  <p className="text-[11px] tabular-nums">
                    Hasil Ya <span className="font-bold">{items.filter((i) => i.yaTidak === 'Ya').length}/{items.length}</span>
                    {' · '}Hasil Tidak <span className="font-bold">{items.filter((i) => i.yaTidak === 'Tidak').length}</span>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" onClick={() => setInspectRecord(rec)} className="min-h-[40px] flex-1 px-2 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer">
                      <Eye className="w-3.5 h-3.5" /> Lihat
                    </button>
                    <button type="button" onClick={() => exportRecordCsv(rec)} className="min-h-[40px] flex-1 px-2 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer">
                      <Download className="w-3.5 h-3.5" /> Export
                    </button>
                    {canEdit && (
                      <>
                        <button type="button" onClick={() => openEditModal(rec)} className="min-h-[40px] flex-1 px-2 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer">
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button type="button" onClick={() => setDeleteTarget(rec)} className="min-h-[40px] flex-1 px-2 rounded-md border border-rose-300 text-rose-600 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" /> Hapus
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
            {filtered.length === 0 && (
              <p className="py-6 text-center text-xs text-slate-500">Belum ada data Pengujian MCFA.</p>
            )}
          </div>
          <div className="overflow-x-auto hidden sm:block">
            <table className="w-full text-xs min-w-[640px]">
              <thead>
                <tr className="text-left text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3">Periode</th>
                  <th className="py-2 pr-3">Tanggal Pengujian</th>
                  <th className="py-2 pr-3">Hasil Ya</th>
                  <th className="py-2 pr-3">Hasil Tidak</th>
                  <th className="py-2">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((rec) => {
                  const items = rec.mcfaPengujianData?.items ?? [];
                  return (
                    <tr key={rec.id} className="border-t border-slate-100 dark:border-slate-800">
                      <td className="py-2 pr-3 font-semibold">{rec.mcfaPengujianData?.periode ?? rec.title}</td>
                      <td className="py-2 pr-3 whitespace-nowrap">{formatDateId(rec.mcfaPengujianData?.tanggalPengujian ?? rec.date)}</td>
                      <td className="py-2 pr-3 tabular-nums">{items.filter((i) => i.yaTidak === 'Ya').length}/{items.length}</td>
                      <td className="py-2 pr-3 tabular-nums">{items.filter((i) => i.yaTidak === 'Tidak').length}</td>
                      <td className="py-2 whitespace-nowrap">
                        <button type="button" onClick={() => setInspectRecord(rec)} className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 font-semibold inline-flex items-center gap-1 cursor-pointer">
                          <Eye className="w-3 h-3" /> Lihat
                        </button>{' '}
                        <button type="button" onClick={() => exportRecordCsv(rec)} className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 font-semibold inline-flex items-center gap-1 cursor-pointer">
                          <Download className="w-3 h-3" /> Export
                        </button>
                        {canEdit && (
                          <>
                            {' '}
                            <button type="button" onClick={() => openEditModal(rec)} className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 font-semibold inline-flex items-center gap-1 cursor-pointer">
                              <Pencil className="w-3 h-3" /> Edit
                            </button>{' '}
                            <button type="button" onClick={() => setDeleteTarget(rec)} className="px-2 py-1 rounded-md border border-rose-300 text-rose-600 font-semibold inline-flex items-center gap-1 cursor-pointer">
                              <Trash2 className="w-3 h-3" /> Hapus
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr><td colSpan={5} className="py-6 text-center text-slate-500">Belum ada data Pengujian MCFA.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {inspectRecord?.mcfaPengujianData && (
          <section className={cardClass}>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold mr-auto">
                Pemeriksaan dan Pengujian MCFA Gedung MHKN — {inspectRecord.mcfaPengujianData.periode}
              </h3>
              <button type="button" onClick={() => exportRecordCsv(inspectRecord)} className="min-h-[36px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <Download className="w-3.5 h-3.5" /> Export Pengujian MCFA
              </button>
              <button type="button" aria-label="Tutup detail" onClick={() => setInspectRecord(null)} className="p-1 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            {renderItemsTable(inspectRecord.mcfaPengujianData.items, false)}
            {(inspectRecord.documentationPhotos ?? []).length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold">Foto Dokumentasi Umum ({inspectRecord.documentationPhotos!.length})</p>
                <div className="flex flex-wrap gap-2">
                {inspectRecord.documentationPhotos!.map((photo) => (
                  <img key={photo.id} src={photo.dataUrl} alt={photo.fileName} className="w-28 h-28 object-cover rounded-lg border border-slate-200 dark:border-slate-800" />
                ))}
                </div>
              </div>
            )}
          </section>
        )}

        {formOpen && canEdit && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-3" role="dialog" aria-label="Formulir Pengujian MCFA">
            <form onSubmit={handleSubmit} className={`w-full max-w-6xl rounded-2xl p-5 space-y-4 max-h-[94vh] overflow-y-auto ${isDark ? 'bg-slate-900' : 'bg-white'}`}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">
                  {editing ? 'Edit Pengujian MCFA' : 'Input Pengujian MCFA'} — Pemeriksaan dan Pengujian MCFA Gedung MHKN
                </h3>
                <button type="button" aria-label="Tutup formulir" onClick={() => setFormOpen(false)} className="p-1 cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
              <p className="text-[11px] text-slate-500">
                Isian teks tersimpan otomatis sebagai draf di perangkat ini. Foto
                dokumentasi per item (maks 3 foto/item, terkompresi) ikut tersimpan
                sesudah tombol Simpan ditekan; foto yang belum disimpan perlu
                dipilih ulang bila keluar tiba-tiba.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block text-[11px] font-semibold">Periode
                  <input required value={form.periode} onChange={(e) => setForm({ ...form, periode: e.target.value })} className={inputClass} />
                </label>
                <label className="block text-[11px] font-semibold">Tanggal Pengujian
                  <input type="date" required value={form.tanggalPengujian} onChange={(e) => setForm({ ...form, tanggalPengujian: e.target.value })} className={inputClass} />
                </label>
                <label className="block text-[11px] font-semibold">Gedung
                  <input value={form.gedung} onChange={(e) => setForm({ ...form, gedung: e.target.value })} className={inputClass} />
                </label>
              </div>
              {renderItemsTable(form.items, true)}
              <label className="block text-[11px] font-semibold">Catatan Umum
                <textarea value={form.catatanUmum ?? ''} onChange={(e) => setForm({ ...form, catatanUmum: e.target.value })} rows={2} className={inputClass} />
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input ref={photoInputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => handlePhotos(e.target.files)} />
                <button type="button" onClick={() => photoInputRef.current?.click()} className="min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  <Camera className="w-3.5 h-3.5" /> Tambah Foto Dokumentasi Umum (maks 6)
                </button>
                <span className="text-[11px] text-slate-500">{photos.length} foto umum</span>
              </div>
              <PengisiSignerField user={user} value={pengisi} onChange={setPengisi} />
              {formError && <p className="text-xs font-semibold text-rose-600">{formError}</p>}
              <button type="submit" disabled={submitting} className="w-full min-h-[42px] rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-sm font-semibold cursor-pointer disabled:opacity-60">
                {submitting ? 'Menyimpan…' : 'Simpan Pengujian MCFA'}
              </button>
            </form>
          </div>
        )}
        <ConfirmDeleteModal
          open={Boolean(deleteTarget)}
          itemName={deleteTarget?.title ?? ''}
          itemDetail={deleteTarget?.code}
          deleting={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
        />
      </div>
    );
  }
);
