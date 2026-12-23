import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Camera,
  ChevronDown,
  ClipboardCheck,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  RONDE_MHG_LEGENDA,
  RONDE_MHG_SECTIONS,
  getRondeMhgSection,
  type RondeMhgSectionId,
} from '../data/rondeMhgConfig';
import type { HseRecord, RondeMhgPayload, SessionUser } from '../types/hse';
import type { PrintableReportData } from '../utils/exportHelpers';
import { buildRondeMhgNotulen, computeRondeMhgStats } from '../utils/rondeMhgExport';
import { compressImageFileToDataUrl } from '../utils/imageCompression';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';

/**
 * Ronde Fasilitas MHG — Checklist Facility Tour FMSGA dari Excel
 * unggahan pengguna, enam bagian: Biomedis, Kesling, FMS-Sipil, GA,
 * K3, FMS. Pola mengikuti ronde MHKN: foto + caption temuan, ceklis
 * skor 10/0/NA per sheet, notulen otomatis dari item skor 0, daftar
 * hadir, draf otomatis, edit ronde tersimpan, hapus berpop-up,
 * filter tahun/bulan, export mengikuti bentuk sheet Excel.
 */

export interface FacilityRoundMhgHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface Props {
  user: SessionUser;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateRecord: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord: (recordId: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

const SECTION_TONES: Record<string, string> = {
  biomedis: 'from-sky-600 to-blue-800',
  kesling: 'from-emerald-600 to-teal-800',
  'fms-sipil': 'from-amber-600 to-orange-800',
  ga: 'from-violet-600 to-purple-800',
  k3: 'from-red-600 to-rose-800',
  fms: 'from-indigo-600 to-blue-900',
};

const DRAFT_PREFIX = 'mhkn_hse_ronde_mhg_draft_v1:';

function emptyPayload(sectionId: RondeMhgSectionId, userName: string): RondeMhgPayload {
  const section = getRondeMhgSection(sectionId);
  return {
    sectionId,
    sectionLabel: section.label,
    tanggalPelaksanaan: new Date().toISOString().slice(0, 10),
    petugasPengisi: userName,
    scores: {},
    findings: {},
    photos: [],
    attendees: [],
    notulen: '',
  };
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function buildRondeMhgReport(
  record: HseRecord,
  preparedBy: string
): PrintableReportData | null {
  const data = record.rondeMhgData;
  if (!data) return null;
  const section = getRondeMhgSection(data.sectionId);
  const stats = computeRondeMhgStats(data);
  const headers = section.hasStandard
    ? ['No', 'Kategori Unit', 'Ruangan / Area Spesifik', 'Item Pemeriksaan', 'Standar / Kriteria Kesesuaian', 'Skor', 'Temuan / Catatan Lapangan']
    : ['No', 'Kategori Unit', 'Ruangan / Area Spesifik', 'Item Pemeriksaan', 'Skor', 'Temuan / Catatan Lapangan'];
  const rows = section.items.map((item, i) =>
    section.hasStandard
      ? [String(i + 1), item[0], item[1], item[2], item[3], data.scores?.[String(i)] ?? '', data.findings?.[String(i)] ?? '']
      : [String(i + 1), item[0], item[1], item[2], data.scores?.[String(i)] ?? '', data.findings?.[String(i)] ?? '']
  );
  return {
    title: section.title,
    subtitle: section.subtitle,
    generatedAt: new Date().toISOString(),
    preparedBy,
    metaLines: [
      `Tanggal Pelaksanaan: ${data.tanggalPelaksanaan}`,
      `Petugas yang Mengisi: ${data.petugasPengisi}`,
      `Hasil Skor: ${String(stats.pct).replace('.', ',')}%`,
    ],
    summaryMetrics: [
      { label: 'Hasil Skor', value: `${String(stats.pct).replace('.', ',')}%` },
      { label: 'Sesuai (10)', value: String(stats.sesuai) },
      { label: 'Tidak Sesuai (0)', value: String(stats.tidakSesuai) },
      { label: 'NA', value: String(stats.na) },
    ],
    headers,
    rows,
    filenameBase: `ronde-fasilitas-mhg-${section.id}-${data.tanggalPelaksanaan}`,
    hidePengesahan: true,
    rondeMhg: data,
    documentNumber: record.code,
  };
}

export const FacilityRoundMhgSection = forwardRef<FacilityRoundMhgHandle, Props>(
  function FacilityRoundMhgSection(
    { user, records, onCreateRecord, onUpdateRecord, onDeleteRecord, onOpenPrintReport },
    ref
  ) {
    const [sectionId, setSectionId] = useState<RondeMhgSectionId>('biomedis');
    const section = getRondeMhgSection(sectionId);
    const [search, setSearch] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [form, setForm] = useState<RondeMhgPayload>(() => emptyPayload('biomedis', user.name));
    const [itemSearch, setItemSearch] = useState('');
    const [onlyUnscored, setOnlyUnscored] = useState(false);
    const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [draftAt, setDraftAt] = useState<string | null>(null);
    const photoInputRef = useRef<HTMLInputElement | null>(null);

    const mhgRecords = useMemo(
      () =>
        records
          .filter((r) => r.rondeMhgData)
          .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
      [records]
    );
    const sectionRecords = useMemo(
      () => mhgRecords.filter((r) => r.rondeMhgData?.sectionId === sectionId),
      [mhgRecords, sectionId]
    );
    const searched = useMemo(() => {
      const q = search.trim().toLowerCase();
      if (!q) return sectionRecords;
      return sectionRecords.filter((r) =>
        `${r.code} ${r.title} ${r.pic} ${r.date}`.toLowerCase().includes(q)
      );
    }, [sectionRecords, search]);
    const ym = useYearMonthFilter(searched, (r) => r.rondeMhgData?.tanggalPelaksanaan || r.date);

    const draftKey = `${DRAFT_PREFIX}${sectionId}:${editingId ?? 'baru'}`;

    // Draf otomatis: setiap perubahan formulir disimpan per perangkat.
    useEffect(() => {
      if (!formOpen) return;
      try {
        window.localStorage.setItem(
          draftKey,
          JSON.stringify({ savedAt: new Date().toISOString(), form })
        );
        setDraftAt(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }));
      } catch {
        // Penyimpanan penuh (foto besar): coba tanpa foto.
        try {
          window.localStorage.setItem(
            draftKey,
            JSON.stringify({ savedAt: new Date().toISOString(), form: { ...form, photos: [] } })
          );
        } catch {
          /* abaikan */
        }
      }
    }, [form, formOpen, draftKey]);

    const openCreate = (targetSection: RondeMhgSectionId = sectionId) => {
      setSectionId(targetSection);
      setEditingId(null);
      let initial = emptyPayload(targetSection, user.name);
      try {
        const raw = window.localStorage.getItem(`${DRAFT_PREFIX}${targetSection}:baru`);
        if (raw) {
          const parsed = JSON.parse(raw) as { form?: RondeMhgPayload };
          if (parsed.form && Object.keys(parsed.form.scores ?? {}).length > 0) {
            initial = { ...initial, ...parsed.form };
          }
        }
      } catch {
        /* abaikan */
      }
      setForm(initial);
      setOpenGroups({});
      setItemSearch('');
      setError('');
      setFormOpen(true);
    };

    const openEdit = (record: HseRecord) => {
      if (!record.rondeMhgData) return;
      setSectionId(record.rondeMhgData.sectionId as RondeMhgSectionId);
      setEditingId(record.id);
      setForm(JSON.parse(JSON.stringify(record.rondeMhgData)) as RondeMhgPayload);
      setOpenGroups({});
      setItemSearch('');
      setError('');
      setFormOpen(true);
    };

    useImperativeHandle(ref, () => ({
      openCreateModal: () => openCreate(),
      openExportReport: () => {
        const target = ym.filtered[0] ?? sectionRecords[0];
        if (target) {
          const report = buildRondeMhgReport(target, user.name);
          if (report) onOpenPrintReport(report);
        } else {
          openCreate();
        }
      },
    }));

    const stats = useMemo(() => computeRondeMhgStats(form), [form]);

    const groups = useMemo(() => {
      const map = new Map<string, { kategori: string; ruangan: string; indexes: number[] }>();
      section.items.forEach((item, i) => {
        const key = `${item[0]}||${item[1]}`;
        if (!map.has(key)) map.set(key, { kategori: item[0], ruangan: item[1], indexes: [] });
        map.get(key)!.indexes.push(i);
      });
      return Array.from(map.entries()).map(([key, value]) => ({ key, ...value }));
    }, [section]);

    const setScore = (index: number, score: string) => {
      setForm((prev) => {
        const scores = { ...prev.scores };
        if (scores[String(index)] === score) delete scores[String(index)];
        else scores[String(index)] = score;
        return { ...prev, scores };
      });
    };

    const handlePhotos = async (files: FileList | null) => {
      if (!files) return;
      const added: RondeMhgPayload['photos'] = [];
      for (const file of Array.from(files).slice(0, 12)) {
        try {
          const dataUrl = await compressImageFileToDataUrl(file, { maxDim: 1600, quality: 0.78 });
          added.push({ id: uid('foto'), dataUrl, caption: '' });
        } catch {
          /* lewati berkas gagal */
        }
      }
      setForm((prev) => ({ ...prev, photos: [...prev.photos, ...added].slice(0, 50) }));
    };

    const handleSave = async () => {
      if (!form.tanggalPelaksanaan) {
        setError('Tanggal Pelaksanaan wajib diisi.');
        return;
      }
      if (!form.petugasPengisi.trim()) {
        setError('Petugas yang Mengisi wajib diisi.');
        return;
      }
      setSaving(true);
      setError('');
      try {
        const data: RondeMhgPayload = {
          ...form,
          sectionLabel: section.label,
          notulen: form.notulen.trim() ? form.notulen : buildRondeMhgNotulen(form),
        };
        const s = computeRondeMhgStats(data);
        const payload: Record<string, unknown> = {
          moduleId: 'k3_keselamatan_kerja',
          subCategory: 'Ronde Fasilitas MHG',
          title: `Ronde Fasilitas MHG — ${section.label}`,
          reportTitle: section.title,
          location: `MHG — ${section.label}`,
          date: data.tanggalPelaksanaan,
          pic: data.petugasPengisi.trim(),
          riskLevel: s.tidakSesuai >= 3 ? 'Tinggi' : s.tidakSesuai > 0 ? 'Sedang' : 'Rendah',
          status: s.tidakSesuai > 0 ? 'Perlu Tindak Lanjut' : 'Sesuai',
          rcaSummary: `${String(s.pct).replace('.', ',')}% · ${s.sesuai} sesuai · ${s.tidakSesuai} tidak sesuai · ${s.na} NA`,
          rondeMhgData: data,
          notes: `Ronde Fasilitas MHG bagian ${section.label}: hasil skor ${String(s.pct).replace('.', ',')}%, ${s.tidakSesuai} item tidak sesuai standar.`,
        };
        if (editingId) await onUpdateRecord(editingId, payload);
        else await onCreateRecord(payload);
        try {
          window.localStorage.removeItem(draftKey);
        } catch {
          /* abaikan */
        }
        setFormOpen(false);
        setEditingId(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal menyimpan ronde MHG.');
      } finally {
        setSaving(false);
      }
    };

    const inputCls =
      'w-full min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]';

    return (
      <div className="space-y-4">
        {/* Enam bagian MHG */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          {RONDE_MHG_SECTIONS.map((s) => {
            const active = s.id === sectionId;
            const count = mhgRecords.filter((r) => r.rondeMhgData?.sectionId === s.id).length;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSectionId(s.id)}
                className={`text-left rounded-2xl p-3.5 text-white bg-gradient-to-br ${SECTION_TONES[s.id]} cursor-pointer transition-transform hover:-translate-y-0.5 ${
                  active ? 'ring-4 ring-amber-400/70' : 'opacity-90'
                }`}
              >
                <ClipboardCheck className="w-5 h-5 mb-2" />
                <p className="font-display font-bold text-sm leading-tight">{s.label}</p>
                <p className="text-[11px] opacity-90 mt-1">
                  {s.items.length} item · {count} ronde
                </p>
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C2E] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                Ronde Fasilitas MHG — {section.label}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{section.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => openCreate()}
              className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Mulai Ronde {section.label}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kode, petugas, tanggal..."
                className={`${inputCls} pl-9`}
              />
            </div>
            <YearMonthFilter
              idPrefix="ronde-mhg"
              year={ym.year}
              month={ym.month}
              onYearChange={ym.setYear}
              onMonthChange={ym.setMonth}
              years={ym.years}
              yearCounts={ym.yearCounts}
              totalCount={ym.totalCount}
              shownCount={ym.shownCount}
              countNoun="ronde"
            />
          </div>

          {ym.filtered.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
              Belum ada ronde MHG bagian {section.label} pada saringan ini.
            </p>
          ) : (
            <div className="space-y-2">
              {ym.filtered.map((record) => {
                const data = record.rondeMhgData!;
                const s = computeRondeMhgStats(data);
                return (
                  <div
                    key={record.id}
                    className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-sm text-slate-900 dark:text-white">
                        {record.code} · {data.tanggalPelaksanaan}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Petugas: {data.petugasPengisi} · Hasil skor{' '}
                        {String(s.pct).replace('.', ',')}% ({s.sesuai} sesuai, {s.tidakSesuai}{' '}
                        tidak sesuai, {s.na} NA) · {record.status}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const report = buildRondeMhgReport(record, user.name);
                        if (report) onOpenPrintReport(report);
                      }}
                      className="min-h-[36px] px-3 rounded-lg border border-[#0054A6]/30 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" /> Pratinjau &amp; Export
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(record)}
                      className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(record)}
                      className="min-h-[36px] px-3 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Hapus
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {formOpen && (
          <div className="fixed inset-0 z-[60] bg-slate-950/60 backdrop-blur-xs overflow-y-auto p-2 sm:p-5 flex justify-center items-start">
            <div className="w-full max-w-5xl bg-white dark:bg-[#111C2E] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl">
              <div className="sticky top-0 z-10 px-4 sm:px-6 py-4 bg-white dark:bg-[#111C2E] border-b border-slate-200 dark:border-slate-800 rounded-t-2xl flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                    {editingId ? 'Edit' : 'Mulai'} Ronde Fasilitas MHG — {section.label}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {section.title} · {stats.scored}/{stats.total} item terisi · Hasil skor{' '}
                    {String(stats.pct).replace('.', ',')}%
                    {draftAt ? ` · Draf tersimpan ${draftAt}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  aria-label="Tutup formulir ronde MHG"
                  className="p-2 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="px-4 sm:px-6 py-4 space-y-4">
                {error && (
                  <div className="rounded-lg px-3.5 py-2 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs font-medium text-red-700 dark:text-red-300">
                    {error}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Tanggal Pelaksanaan
                    </span>
                    <input
                      type="date"
                      value={form.tanggalPelaksanaan}
                      onChange={(e) => setForm({ ...form, tanggalPelaksanaan: e.target.value })}
                      className={inputCls}
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Petugas yang Mengisi
                    </span>
                    <input
                      value={form.petugasPengisi}
                      onChange={(e) => setForm({ ...form, petugasPengisi: e.target.value })}
                      className={inputCls}
                    />
                  </label>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{RONDE_MHG_LEGENDA}</p>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      value={itemSearch}
                      onChange={(e) => setItemSearch(e.target.value)}
                      placeholder="Cari item / ruangan / kategori..."
                      className={`${inputCls} pl-9`}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setOnlyUnscored((v) => !v)}
                    className={`min-h-[40px] px-3.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                      onlyUnscored
                        ? 'bg-amber-500 text-white border-amber-500'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    Hanya belum terisi ({stats.belum})
                  </button>
                </div>

                <div className="space-y-2">
                  {groups.map((group, groupIndex) => {
                    const q = itemSearch.trim().toLowerCase();
                    const visible = group.indexes.filter((i) => {
                      if (onlyUnscored && form.scores[String(i)]) return false;
                      if (!q) return true;
                      const item = section.items[i];
                      return `${item[0]} ${item[1]} ${item[2]} ${item[3]}`
                        .toLowerCase()
                        .includes(q);
                    });
                    if (visible.length === 0) return null;
                    const open = q ? true : (openGroups[group.key] ?? groupIndex === 0);
                    const groupScored = group.indexes.filter((i) => form.scores[String(i)]).length;
                    const groupZero = group.indexes.filter(
                      (i) => form.scores[String(i)] === '0'
                    ).length;
                    return (
                      <div
                        key={group.key}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setOpenGroups((prev) => ({ ...prev, [group.key]: !open }))
                          }
                          className="w-full px-3.5 py-3 flex items-center gap-2 text-left bg-slate-50 dark:bg-slate-900/70 cursor-pointer"
                        >
                          <ChevronDown
                            className={`w-4 h-4 shrink-0 transition-transform ${open ? '' : '-rotate-90'}`}
                          />
                          <span className="font-semibold text-sm text-slate-900 dark:text-white flex-1 min-w-0">
                            {group.kategori} — {group.ruangan}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {groupScored}/{group.indexes.length} terisi
                            {groupZero > 0 ? ` · ${groupZero} skor 0` : ''}
                          </span>
                        </button>
                        {open && (
                          <div className="divide-y divide-slate-100 dark:divide-slate-800">
                            {visible.map((i) => {
                              const item = section.items[i];
                              const score = form.scores[String(i)] ?? '';
                              return (
                                <div key={i} className="px-3.5 py-3 space-y-2">
                                  <p className="text-sm text-slate-900 dark:text-slate-100">
                                    <span className="font-mono text-xs text-slate-400 mr-2">
                                      {i + 1}
                                    </span>
                                    {item[2]}
                                  </p>
                                  {section.hasStandard && item[3] && (
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                      Standar: {item[3]}
                                    </p>
                                  )}
                                  <div className="flex flex-wrap items-center gap-2">
                                    {(
                                      [
                                        ['10', '10 · Sesuai', 'bg-emerald-600 border-emerald-600'],
                                        ['0', '0 · Tidak sesuai', 'bg-red-600 border-red-600'],
                                        ['NA', 'NA', 'bg-slate-500 border-slate-500'],
                                      ] as const
                                    ).map(([value, label, activeCls]) => (
                                      <button
                                        key={value}
                                        type="button"
                                        onClick={() => setScore(i, value)}
                                        className={`min-h-[36px] px-3.5 rounded-lg border text-xs font-bold cursor-pointer ${
                                          score === value
                                            ? `${activeCls} text-white`
                                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                                        }`}
                                      >
                                        {label}
                                      </button>
                                    ))}
                                    <input
                                      value={form.findings[String(i)] ?? ''}
                                      onChange={(e) =>
                                        setForm((prev) => ({
                                          ...prev,
                                          findings: {
                                            ...prev.findings,
                                            [String(i)]: e.target.value,
                                          },
                                        }))
                                      }
                                      placeholder="Temuan / Catatan Lapangan"
                                      className="flex-1 min-w-[180px] min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Foto dokumentasi + caption */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                      <Camera className="w-4 h-4" /> Dokumentasi Foto Temuan
                    </h4>
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      Tambah Foto
                    </button>
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        void handlePhotos(e.target.files);
                        e.target.value = '';
                      }}
                    />
                  </div>
                  {form.photos.length > 0 && (
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      {form.photos.map((photo) => (
                        <div
                          key={photo.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
                        >
                          <img
                            src={photo.dataUrl}
                            alt="Dokumentasi ronde MHG"
                            className="w-full h-32 object-cover"
                          />
                          <div className="p-2 flex gap-1.5">
                            <input
                              value={photo.caption}
                              onChange={(e) =>
                                setForm((prev) => ({
                                  ...prev,
                                  photos: prev.photos.map((p) =>
                                    p.id === photo.id ? { ...p, caption: e.target.value } : p
                                  ),
                                }))
                              }
                              placeholder="Caption temuan"
                              className="flex-1 min-w-0 min-h-[34px] px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                            />
                            <button
                              type="button"
                              aria-label="Hapus foto"
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  photos: prev.photos.filter((p) => p.id !== photo.id),
                                }))
                              }
                              className="p-2 text-red-500 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Daftar hadir */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                      <Users className="w-4 h-4" /> Daftar Hadir
                    </h4>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          attendees: [...prev.attendees, { nama: '', unit: '' }],
                        }))
                      }
                      className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      Tambah Peserta
                    </button>
                  </div>
                  {form.attendees.map((attendee, idx) => (
                    <div key={idx} className="flex gap-2">
                      <input
                        value={attendee.nama}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            attendees: prev.attendees.map((a, j) =>
                              j === idx ? { ...a, nama: e.target.value } : a
                            ),
                          }))
                        }
                        placeholder="Nama peserta"
                        className={inputCls}
                      />
                      <input
                        value={attendee.unit}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            attendees: prev.attendees.map((a, j) =>
                              j === idx ? { ...a, unit: e.target.value } : a
                            ),
                          }))
                        }
                        placeholder="Unit / Bagian"
                        className={inputCls}
                      />
                      <button
                        type="button"
                        aria-label="Hapus peserta"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            attendees: prev.attendees.filter((_, j) => j !== idx),
                          }))
                        }
                        className="p-2 text-red-500 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Notulen otomatis */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                      Notulen
                    </h4>
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, notulen: buildRondeMhgNotulen(prev) }))}
                      className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      Susun Otomatis dari Skor 0
                    </button>
                  </div>
                  <textarea
                    value={form.notulen}
                    onChange={(e) => setForm({ ...form, notulen: e.target.value })}
                    rows={5}
                    placeholder="Kosongkan untuk disusun otomatis dari item berskor 0 saat disimpan."
                    className={`${inputCls} py-2.5`}
                  />
                </div>
              </div>

              <div className="sticky bottom-0 px-4 sm:px-6 py-3.5 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-b-2xl flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Hasil skor {String(stats.pct).replace('.', ',')}% · {stats.sesuai} sesuai ·{' '}
                  {stats.tidakSesuai} tidak sesuai · {stats.na} NA · {stats.belum} belum terisi
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className="min-h-[40px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave()}
                    className="min-h-[40px] px-5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                  >
                    {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan Ronde MHG'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <ConfirmDeleteModal
          open={deleteTarget !== null}
          itemName={deleteTarget?.title ?? ''}
          itemDetail={deleteTarget?.code}
          deleting={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => {
            if (!deleteTarget) return;
            setDeleting(true);
            void onDeleteRecord(deleteTarget.id)
              .then(() => setDeleteTarget(null))
              .finally(() => setDeleting(false));
          }}
        />
      </div>
    );
  }
);
