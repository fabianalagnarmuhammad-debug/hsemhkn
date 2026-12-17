import { forwardRef, useImperativeHandle, useMemo, useRef, useState, type FormEvent } from 'react';
import { getDynamicChecklistYears, replaceIsoDateYear } from '../utils/checklistPeriod';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Eye,
  FileDown,
  MapPin,
  Paperclip,
  Plus,
  Search,
  ShieldCheck,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import {
  FIRE_CHECKLIST_CONFIGS,
  computeFireChecklistCompliance,
  createDefaultFireChecklist,
  matchesFireChecklistCategory,
  type FireChecklistCategoryKey,
} from '../data/fireProtectionConfig';
import type {
  ChecklistItem,
  HseRecord,
  RecordStatus,
  ReportAttachment,
  SessionUser,
} from '../types/hse';
import {
  buildFireChecklistReport,
  buildSingleFireChecklistReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';

export interface FireChecklistPanelHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface FireChecklistPanelProps {
  categoryKey: FireChecklistCategoryKey;
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, verificationNote: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

const STATUS_FILTERS: Array<'ALL' | RecordStatus> = [
  'ALL',
  'Sesuai',
  'Perlu Tindak Lanjut',
  'Menunggu Verifikasi',
  'Selesai',
];

const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024;

function formatDateId(isoDate: string): string {
  if (!isoDate) return '-';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getStatusAccent(status: RecordStatus, isDark: boolean): { dot: string; text: string } {
  switch (status) {
    case 'Sesuai':
    case 'Selesai':
      return {
        dot: 'bg-[#00A651]',
        text: isDark ? 'text-emerald-300' : 'text-[#008742]',
      };
    case 'Perlu Tindak Lanjut':
    case 'Terlambat':
      return {
        dot: 'bg-[#003B73]',
        text: isDark ? 'text-sky-300' : 'text-[#003B73]',
      };
    default:
      return {
        dot: 'bg-[#0054A6]',
        text: isDark ? 'text-sky-300' : 'text-[#0054A6]',
      };
  }
}

export const FireChecklistPanel = forwardRef<FireChecklistPanelHandle, FireChecklistPanelProps>(
  function FireChecklistPanel(
    {
      categoryKey,
      user,
      theme,
      records,
      onCreateRecord,
      onVerifyRecord,
      onOpenPrintReport,
    },
    ref
  ) {
    const config = FIRE_CHECKLIST_CONFIGS[categoryKey];
    const isDark = theme === 'dark';
    const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

    const categoryRecords = useMemo(
      () =>
        records
          .filter((r) => matchesFireChecklistCategory(r, categoryKey))
          .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
      [records, categoryKey]
    );

    const [statusFilter, setStatusFilter] = useState<'ALL' | RecordStatus>('ALL');
    const [searchQuery, setSearchQuery] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);

    // Form state
    const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [location, setLocation] = useState(config.defaultLocations[0] ?? '');
    const [documentRef, setDocumentRef] = useState('');
    const [pic, setPic] = useState(user.name);
    const [checklist, setChecklist] = useState<ChecklistItem[]>(() =>
      createDefaultFireChecklist(categoryKey)
    );
    const [notes, setNotes] = useState('');
    const [attachment, setAttachment] = useState<ReportAttachment | undefined>(undefined);
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    // Verification state
    const [verifyNote, setVerifyNote] = useState('');
    const [verifying, setVerifying] = useState(false);

    const filteredRecords = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return categoryRecords.filter((rec) => {
        if (statusFilter !== 'ALL' && rec.status !== statusFilter) return false;
        if (!q) return true;
        const hay = [
          rec.code,
          rec.title,
          rec.location,
          rec.pic,
          rec.documentRef ?? '',
          rec.notes ?? '',
          ...(rec.checklist?.map((c) => `${c.label} ${c.note ?? ''}`) ?? []),
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      });
    }, [categoryRecords, statusFilter, searchQuery]);

    const summary = useMemo(() => {
      const total = categoryRecords.length;
      const pcts = categoryRecords.map((r) =>
        r.checklist && r.checklist.length > 0
          ? computeFireChecklistCompliance(r.checklist).percent
          : typeof r.numericValue === 'number'
            ? r.numericValue
            : 100
      );
      const avgPct =
        pcts.length > 0 ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 0;
      const fullCount = pcts.filter((p) => p === 100).length;
      const followUpCount = categoryRecords.filter(
        (r) =>
          r.status === 'Perlu Tindak Lanjut' ||
          r.status === 'Menunggu Verifikasi' ||
          r.status === 'Terlambat'
      ).length;
      const totalFindings = categoryRecords.reduce(
        (acc, r) => acc + (r.checklist ? r.checklist.filter((c) => !c.checked).length : 0),
        0
      );
      return { total, avgPct, fullCount, followUpCount, totalFindings };
    }, [categoryRecords]);

    const formCompliance = useMemo(() => computeFireChecklistCompliance(checklist), [checklist]);

    const openCreateModal = () => {
      setDate(new Date().toISOString().slice(0, 10));
      setLocation(config.defaultLocations[0] ?? '');
      setDocumentRef('');
      setPic(user.name);
      setChecklist(createDefaultFireChecklist(categoryKey));
      setNotes('');
      setAttachment(undefined);
      setFormError('');
      setFormOpen(true);
    };

    const openExportReport = () => {
      onOpenPrintReport(buildFireChecklistReport(config.title, config.shortTitle, filteredRecords, user.name));
    };

    useImperativeHandle(ref, () => ({
      openCreateModal,
      openExportReport,
    }));

    const handleToggleItem = (id: string, checked: boolean) => {
      setChecklist((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, checked, note: checked ? '' : item.note ?? '' } : item
        )
      );
    };

    const handleItemNoteChange = (id: string, note: string) => {
      setChecklist((prev) => prev.map((item) => (item.id === id ? { ...item, note } : item)));
    };

    const handleMarkAllCompliant = () => {
      setChecklist((prev) => prev.map((item) => ({ ...item, checked: true, note: '' })));
    };

    const handleFileSelect = (file: File | null) => {
      if (!file) return;
      if (file.size > MAX_ATTACHMENT_BYTES) {
        setFormError('Ukuran berkas lampiran maksimal 4 MB.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setAttachment({
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            sizeBytes: file.size,
            uploadedAt: new Date().toISOString(),
            dataUrl: reader.result,
          });
          setFormError('');
        }
      };
      reader.readAsDataURL(file);
    };

    const handleSubmit = async (e: FormEvent) => {
      e.preventDefault();
      const cleanLocation = location.trim();
      if (!cleanLocation) {
        setFormError('Area / lokasi wajib diisi.');
        return;
      }

      const hasFindings = formCompliance.findings.length > 0;
      const computedStatus: RecordStatus = hasFindings ? 'Perlu Tindak Lanjut' : 'Sesuai';
      const computedRisk = hasFindings
        ? formCompliance.findings.length >= 2
          ? 'Tinggi'
          : 'Sedang'
        : 'Rendah';

      setSubmitting(true);
      setFormError('');
      try {
        await onCreateRecord({
          moduleId: 'k3_proteksi_kebakaran',
          subCategory: config.subCategory,
          title: `${config.shortTitle} — ${cleanLocation}`,
          reportTitle: `${config.title} — ${cleanLocation}`,
          location: cleanLocation,
          date,
          status: computedStatus,
          riskLevel: computedRisk,
          pic: pic.trim() || user.name,
          numericValue: formCompliance.percent,
          numericTarget: 100,
          numericUnit: '%',
          documentRef: documentRef.trim() || undefined,
          checklist: checklist.map((item) => ({
            id: item.id,
            label: item.label,
            checked: item.checked,
            note: item.note?.trim() || undefined,
          })),
          notes:
            notes.trim() ||
            (hasFindings
              ? `Ditemukan ${formCompliance.findings.length} indikator belum sesuai pada ${cleanLocation}.`
              : `Seluruh ${formCompliance.total} indikator ${config.shortTitle} terpenuhi 100%.`),
          attachment,
        });
        setFormOpen(false);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan daftar periksa.');
      } finally {
        setSubmitting(false);
      }
    };

    const handleVerify = async (status: RecordStatus) => {
      if (!inspectRecord) return;
      setVerifying(true);
      try {
        await onVerifyRecord(inspectRecord.id, status, verifyNote.trim());
        setInspectRecord((prev) =>
          prev
            ? {
                ...prev,
                status,
                verifiedBy: user.name,
                verifiedAt: new Date().toISOString(),
                verificationNote: verifyNote.trim() || undefined,
              }
            : null
        );
      } finally {
        setVerifying(false);
      }
    };

    const cardSurface = isDark
      ? 'bg-[#0F1E34] border-slate-800 text-slate-100'
      : 'bg-white border-[#DCE7F3] text-slate-900';
    const subtleText = isDark ? 'text-slate-400' : 'text-slate-500';
    const inputSurface = isDark
      ? 'bg-slate-900/90 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-[#00A651]'
      : 'bg-white border-[#CBDCEB] text-slate-900 placeholder:text-slate-400 focus:border-[#0054A6]';

    const datalistId = `fire-loc-${categoryKey}`;

    return (
      <div className="space-y-4">
        {/* Section Intro Banner */}
        <div
          className={`rounded-xl border px-5 py-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between ${
            isDark
              ? 'bg-[#0F2440] border-sky-800/70 text-slate-100'
              : 'bg-[#EFF6FC] border-[#B8D4EE] text-[#003B73]'
          }`}
        >
          <div>
            <h2 className="font-display text-sm sm:text-base font-bold">{config.title}</h2>
            {config.subtitle && (
              <p className={`text-xs mt-0.5 ${isDark ? 'text-sky-200/80' : 'text-[#0054A6]/90'}`}>
                {config.subtitle}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openExportReport}
              className={`min-h-[38px] px-3.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                isDark
                  ? 'border-sky-700 bg-slate-900 text-sky-200 hover:bg-slate-800'
                  : 'border-[#B8D4EE] bg-white text-[#0054A6] hover:bg-sky-50'
              }`}
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Ekspor Rekap</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[38px] px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Isi {config.shortTitle}</span>
            </button>
          </div>
        </div>

        {/* 3 Concise KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${subtleText}`}>Total Pemeriksaan</span>
              <ClipboardCheck className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold tabular-nums">{summary.total}</span>
              <span className={`text-xs ${subtleText}`}>
                Lembar · {config.items.length} indikator standar
              </span>
            </div>
          </div>

          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${subtleText}`}>Rata-Rata Kepatuhan</span>
              <ShieldCheck className="w-4 h-4 text-[#00A651] dark:text-emerald-400" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-[#00A651] dark:text-emerald-400 tabular-nums">
                {summary.avgPct}%
              </span>
              <span className={`text-xs ${subtleText}`}>
                {summary.fullCount}/{summary.total} lulus 100%
              </span>
            </div>
          </div>

          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${subtleText}`}>Temuan / Tindak Lanjut</span>
              <AlertTriangle className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-[#0054A6] dark:text-sky-300 tabular-nums">
                {summary.followUpCount}
              </span>
              <span className={`text-xs ${subtleText}`}>
                Laporan · {summary.totalFindings} poin temuan
              </span>
            </div>
          </div>
        </div>

        {/* Filter Bar & Table */}
        <div className={`rounded-xl border ${cardSurface}`}>
          <div
            className={`flex flex-col gap-3 border-b px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between ${
              isDark ? 'border-slate-800' : 'border-[#DCE7F3]'
            }`}
          >
            <div
              className={`flex flex-wrap items-center gap-1 rounded-lg p-1 ${
                isDark ? 'bg-slate-900' : 'bg-[#F1F6FB]'
              }`}
            >
              {STATUS_FILTERS.map((status) => {
                const active = statusFilter === status;
                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? isDark
                          ? 'bg-[#0054A6] text-white'
                          : 'bg-white text-[#0054A6] shadow-xs font-semibold'
                        : isDark
                          ? 'text-slate-400 hover:text-slate-200'
                          : 'text-slate-600 hover:text-[#003B73]'
                    }`}
                  >
                    {status === 'ALL' ? 'Semua Status' : status}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-72">
              <Search className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${subtleText}`} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode, lokasi, petugas, temuan..."
                className={`w-full rounded-lg border py-1.5 pl-9 pr-3 text-xs outline-none ${inputSurface}`}
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr
                  className={`border-b text-[11px] font-semibold uppercase tracking-wide ${
                    isDark
                      ? 'border-slate-800 bg-slate-900/50 text-slate-400'
                      : 'border-[#DCE7F3] bg-[#F7FAFD] text-slate-600'
                  }`}
                >
                  <th className="px-4 py-3">Kode &amp; Tanggal</th>
                  <th className="px-3 py-3">Area / Lokasi &amp; Petugas</th>
                  <th className="px-3 py-3">Hasil Daftar Periksa</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center">
                      <p className="text-sm font-medium">Belum ada data {config.shortTitle}</p>
                      <p className={`mt-1 text-xs ${subtleText}`}>
                        Klik tombol &ldquo;Isi {config.shortTitle}&rdquo; untuk mulai mencatat pemeriksaan.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((rec) => {
                    const comp = computeFireChecklistCompliance(rec.checklist);
                    const pct =
                      comp.total > 0
                        ? comp.percent
                        : typeof rec.numericValue === 'number'
                          ? rec.numericValue
                          : 100;
                    const statusStyle = getStatusAccent(rec.status, isDark);

                    return (
                      <tr
                        key={rec.id}
                        className={`transition-colors ${
                          isDark ? 'hover:bg-slate-900/60' : 'hover:bg-[#F7FAFD]'
                        }`}
                      >
                        <td className="px-4 py-3.5 align-top">
                          <div className="font-mono font-semibold text-[#0054A6] dark:text-sky-300 tabular-nums">
                            {rec.code}
                          </div>
                          <div className={`mt-0.5 tabular-nums ${subtleText}`}>
                            {formatDateId(rec.date)}
                          </div>
                          {rec.documentRef && (
                            <div className={`mt-0.5 text-[11px] font-medium ${subtleText}`}>
                              {rec.documentRef}
                            </div>
                          )}
                        </td>

                        <td className="px-3 py-3.5 align-top">
                          <div className="flex items-start gap-1.5 font-medium">
                            <MapPin className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${subtleText}`} />
                            <span>{rec.location}</span>
                          </div>
                          <div className={`mt-1 flex flex-wrap items-center gap-2 text-[11px] ${subtleText}`}>
                            <span>Petugas: {rec.pic}</span>
                            {rec.attachment && (
                              <span className="inline-flex items-center gap-1 text-[#0054A6] dark:text-sky-300 font-medium">
                                <Paperclip className="w-3 h-3" />
                                {rec.attachment.fileName}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-3 py-3.5 align-top">
                          <div className="flex items-center gap-2.5">
                            {rec.checklist && rec.checklist.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1 max-w-[140px]">
                                {rec.checklist.map((item, idx) => (
                                  <span
                                    key={item.id || idx}
                                    className={`h-2.5 w-2.5 rounded-xs ${
                                      item.checked ? 'bg-[#00A651]' : 'bg-[#003B73] dark:bg-sky-400'
                                    }`}
                                    title={`${idx + 1}. ${item.label} — ${item.checked ? 'Sesuai' : 'Temuan'}`}
                                  />
                                ))}
                              </div>
                            )}
                            <span className="font-mono font-semibold tabular-nums">
                              {comp.total > 0 ? `${comp.passed}/${comp.total}` : 'Cek'} · {pct}%
                            </span>
                          </div>

                          {comp.findings.length > 0 ? (
                            <p className={`mt-1 text-[11px] font-medium ${isDark ? 'text-sky-300' : 'text-[#003B73]'}`}>
                              Temuan: {comp.findings[0].note?.trim() || comp.findings[0].label}
                              {comp.findings.length > 1 ? ` (+${comp.findings.length - 1} lainnya)` : ''}
                            </p>
                          ) : (
                            <p className={`mt-1 line-clamp-1 text-[11px] ${subtleText}`}>
                              {rec.notes || 'Seluruh indikator terpenuhi sesuai standar.'}
                            </p>
                          )}
                        </td>

                        <td className="px-3 py-3.5 align-top">
                          <div className={`inline-flex items-center gap-1.5 font-semibold ${statusStyle.text}`}>
                            <span className={`h-2 w-2 rounded-full ${statusStyle.dot}`} />
                            <span>{rec.status}</span>
                          </div>
                          {rec.verifiedBy && (
                            <div className={`mt-0.5 text-[11px] ${subtleText}`}>
                              Verif: {rec.verifiedBy}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3.5 align-top text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setInspectRecord(rec);
                              setVerifyNote(rec.verificationNote ?? '');
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                              isDark
                                ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                                : 'border-[#B8D4EE] bg-white text-[#0054A6] hover:bg-[#EFF6FC]'
                            }`}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Lihat Daftar Periksa</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Create Checklist Modal */}
        {formOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div
              className={`flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${cardSurface}`}
            >
              <div
                className={`flex items-center justify-between border-b px-6 py-4 ${
                  isDark ? 'border-slate-800' : 'border-[#DCE7F3]'
                }`}
              >
                <div>
                  <h3 className="text-base font-bold">Isi {config.title}</h3>
                  <p className={`text-xs ${subtleText}`}>
                    Tandai setiap parameter sebagai Sesuai atau Temuan, lengkapi catatan &amp; bukti bila diperlukan.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  aria-label="Tutup formulir"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
                <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                  {formError && (
                    <div className="rounded-lg border border-[#B8D4EE] bg-[#EFF6FC] dark:bg-sky-950/50 dark:border-sky-800 px-4 py-2.5 text-xs font-medium text-[#003B73] dark:text-sky-200">
                      {formError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold">Tahun &amp; Tanggal Pemeriksaan</label>
                      <div className="flex gap-2">
                        <select
                          aria-label="Tahun Pemeriksaan"
                          value={Number((date || '').slice(0, 4)) || new Date().getFullYear()}
                          onChange={(e) => setDate((prev) => replaceIsoDateYear(prev, Number(e.target.value)))}
                          className={`w-28 shrink-0 rounded-lg border px-2.5 py-2 text-sm font-mono font-semibold outline-none cursor-pointer ${inputSurface}`}
                        >
                          {getDynamicChecklistYears([Number((date || '').slice(0, 4)) || 2026]).map((yr) => (
                            <option key={yr} value={yr}>
                              {yr}
                            </option>
                          ))}
                        </select>
                        <input
                          type="date"
                          value={date}
                          onChange={(e) => setDate(e.target.value)}
                          required
                          className={`flex-1 min-w-0 rounded-lg border px-3 py-2 text-sm outline-none ${inputSurface}`}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold">
                        {config.documentRefLabel}
                      </label>
                      <input
                        type="text"
                        value={documentRef}
                        onChange={(e) => setDocumentRef(e.target.value)}
                        placeholder={config.documentRefPlaceholder}
                        className={`w-full rounded-lg border px-3 py-2 text-sm outline-none ${inputSurface}`}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold">Area / Lokasi</label>
                      <input
                        type="text"
                        list={datalistId}
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="Pilih atau ketik lokasi..."
                        required
                        className={`w-full rounded-lg border px-3 py-2 text-sm outline-none ${inputSurface}`}
                      />
                      <datalist id={datalistId}>
                        {config.defaultLocations.map((loc) => (
                          <option key={loc} value={loc} />
                        ))}
                      </datalist>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold">Petugas / Auditor</label>
                      <input
                        type="text"
                        value={pic}
                        onChange={(e) => setPic(e.target.value)}
                        required
                        className={`w-full rounded-lg border px-3 py-2 text-sm outline-none ${inputSurface}`}
                      />
                    </div>
                  </div>

                  {/* Checklist Section */}
                  <div>
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-semibold">
                          Indikator {config.shortTitle} ({config.items.length} Poin)
                        </h4>
                        <p className={`text-xs tabular-nums ${subtleText}`}>
                          Kepatuhan:{' '}
                          <strong className="text-[#00A651] dark:text-emerald-400">
                            {formCompliance.passed}/{formCompliance.total} Sesuai ({formCompliance.percent}%)
                          </strong>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleMarkAllCompliant}
                        className="text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline cursor-pointer"
                      >
                        Tandai semua Sesuai
                      </button>
                    </div>

                    <div className={`mb-3 h-1.5 w-full overflow-hidden rounded-full ${isDark ? 'bg-slate-800' : 'bg-[#E3EEF8]'}`}>
                      <div
                        className="h-full bg-[#00A651] transition-all duration-200"
                        style={{ width: `${formCompliance.percent}%` }}
                      />
                    </div>

                    <div
                      className={`divide-y rounded-xl border ${
                        isDark ? 'divide-slate-800 border-slate-800' : 'divide-[#DCE7F3] border-[#DCE7F3]'
                      }`}
                    >
                      {checklist.map((item, idx) => {
                        const tpl = config.items[idx];
                        return (
                          <div key={item.id} className="px-4 py-3">
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                              <div className="flex items-start gap-2.5">
                                <span className={`mt-0.5 text-xs font-bold tabular-nums ${subtleText}`}>
                                  {idx + 1}.
                                </span>
                                <div>
                                  <div className="text-xs sm:text-sm font-medium leading-snug">
                                    {item.label}
                                  </div>
                                  {tpl?.criterion && (
                                    <div className={`mt-0.5 text-[11px] ${subtleText}`}>
                                      Kriteria: {tpl.criterion}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div
                                className={`flex shrink-0 items-center gap-1 rounded-lg p-1 ${
                                  isDark ? 'bg-slate-900' : 'bg-[#F1F6FB]'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => handleToggleItem(item.id, true)}
                                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                                    item.checked
                                      ? 'bg-[#00A651] text-white'
                                      : isDark
                                        ? 'text-slate-400 hover:text-slate-200'
                                        : 'text-slate-600 hover:text-slate-900'
                                  }`}
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  <span>Sesuai</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleItem(item.id, false)}
                                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                                    !item.checked
                                      ? 'bg-[#003B73] text-white'
                                      : isDark
                                        ? 'text-slate-400 hover:text-slate-200'
                                        : 'text-slate-600 hover:text-slate-900'
                                  }`}
                                >
                                  <X className="h-3.5 w-3.5" />
                                  <span>Temuan</span>
                                </button>
                              </div>
                            </div>

                            {!item.checked && (
                              <div className="mt-2.5 pl-6">
                                <input
                                  type="text"
                                  value={item.note ?? ''}
                                  onChange={(e) => handleItemNoteChange(item.id, e.target.value)}
                                  placeholder="Jelaskan detail temuan & rencana tindak lanjut..."
                                  className={`w-full rounded-lg border px-3 py-1.5 text-xs outline-none ${inputSurface}`}
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Optional Attachment Upload */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold">
                        Catatan / Rekomendasi Umum (Opsional)
                      </label>
                      <textarea
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Ringkasan hasil pemeriksaan atau rekomendasi tindak lanjut..."
                        className={`w-full rounded-lg border px-3 py-2 text-xs outline-none ${inputSurface}`}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold">
                        Lampiran Bukti / Dokumen (Opsional, maks. 4 MB)
                      </label>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.webp"
                        onChange={(e) => handleFileSelect(e.target.files?.[0] ?? null)}
                        className="hidden"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                            isDark
                              ? 'border-slate-700 bg-slate-900 text-sky-300 hover:bg-slate-800'
                              : 'border-[#B8D4EE] bg-[#EFF6FC] text-[#0054A6] hover:bg-[#E0EEF9]'
                          }`}
                        >
                          <Upload className="h-3.5 w-3.5" />
                          <span>{attachment ? 'Ganti Berkas' : 'Unggah Dokumen / Foto'}</span>
                        </button>
                        {attachment && (
                          <button
                            type="button"
                            onClick={() => setAttachment(undefined)}
                            className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                      {attachment && (
                        <p className="mt-1.5 text-[11px] font-medium text-[#00A651] dark:text-emerald-400 truncate">
                          Terlampir: {attachment.fileName}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div
                  className={`flex items-center justify-between border-t px-6 py-4 ${
                    isDark ? 'border-slate-800 bg-slate-900/40' : 'border-[#DCE7F3] bg-[#F7FAFD]'
                  }`}
                >
                  <div className={`text-xs ${subtleText}`}>
                    Status:{' '}
                    <strong className={formCompliance.findings.length > 0 ? 'text-[#003B73] dark:text-sky-300' : 'text-[#00A651]'}>
                      {formCompliance.findings.length > 0 ? 'Perlu Tindak Lanjut' : 'Sesuai'}
                    </strong>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setFormOpen(false)}
                      className={`rounded-lg border px-4 py-2 text-xs font-semibold cursor-pointer ${
                        isDark
                          ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                          : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="rounded-lg bg-[#00A651] hover:bg-[#008C44] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
                    >
                      {submitting ? 'Menyimpan...' : `Simpan ${config.shortTitle}`}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Detail & Verification Modal */}
        {inspectRecord && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div
              className={`flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${cardSurface}`}
            >
              <div
                className={`flex items-start justify-between border-b px-6 py-4 ${
                  isDark ? 'border-slate-800' : 'border-[#DCE7F3]'
                }`}
              >
                <div>
                  <div className={`flex flex-wrap items-center gap-2 text-xs ${subtleText}`}>
                    <span className="font-mono font-semibold text-[#0054A6] dark:text-sky-300">
                      {inspectRecord.code}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatDateId(inspectRecord.date)}</span>
                    {inspectRecord.documentRef && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{inspectRecord.documentRef}</span>
                      </>
                    )}
                  </div>
                  <h3 className="mt-1 text-base font-bold">{inspectRecord.location}</h3>
                  <p className={`text-xs ${subtleText}`}>
                    Petugas: {inspectRecord.pic} · Status: <strong>{inspectRecord.status}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectRecord(null)}
                  aria-label="Tutup detail"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
                {(() => {
                  const comp = computeFireChecklistCompliance(inspectRecord.checklist);
                  const pct =
                    comp.total > 0
                      ? comp.percent
                      : typeof inspectRecord.numericValue === 'number'
                        ? inspectRecord.numericValue
                        : 100;
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-sm font-semibold tabular-nums">
                        Kepatuhan:{' '}
                        <span className="text-[#00A651] dark:text-emerald-400">
                          {comp.total > 0 ? `${comp.passed}/${comp.total} Sesuai (${pct}%)` : `${pct}%`}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenPrintReport(
                            buildSingleFireChecklistReport(config.title, inspectRecord, user.name)
                          )
                        }
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                          isDark
                            ? 'border-slate-700 bg-slate-900 text-sky-300 hover:bg-slate-800'
                            : 'border-[#B8D4EE] bg-[#EFF6FC] text-[#0054A6] hover:bg-[#E0EEF9]'
                        }`}
                      >
                        <FileDown className="h-3.5 w-3.5" />
                        <span>Ekspor Lembar Daftar Periksa</span>
                      </button>
                    </div>
                  );
                })()}

                <div
                  className={`divide-y rounded-xl border ${
                    isDark ? 'divide-slate-800 border-slate-800' : 'divide-[#DCE7F3] border-[#DCE7F3]'
                  }`}
                >
                  {(inspectRecord.checklist ?? []).map((item, idx) => (
                    <div key={item.id || idx} className="flex items-start justify-between gap-4 px-4 py-3">
                      <div className="flex items-start gap-2.5">
                        <span className={`mt-0.5 text-xs font-bold tabular-nums ${subtleText}`}>
                          {idx + 1}.
                        </span>
                        <div>
                          <div className="text-xs sm:text-sm font-medium">{item.label}</div>
                          {item.note && (
                            <div className="mt-1 text-xs font-medium text-[#003B73] dark:text-sky-300">
                              Temuan: {item.note}
                            </div>
                          )}
                        </div>
                      </div>
                      <div
                        className={`inline-flex shrink-0 items-center gap-1 text-xs font-semibold ${
                          item.checked
                            ? 'text-[#00A651] dark:text-emerald-400'
                            : 'text-[#003B73] dark:text-sky-300'
                        }`}
                      >
                        {item.checked ? (
                          <>
                            <CheckCircle2 className="h-4 w-4" />
                            <span>Sesuai</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="h-4 w-4" />
                            <span>Temuan</span>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {inspectRecord.notes && (
                  <div>
                    <div className={`text-[11px] font-semibold uppercase tracking-wide ${subtleText}`}>
                      Catatan / Tindak Lanjut
                    </div>
                    <p className="mt-1 text-xs sm:text-sm leading-relaxed">{inspectRecord.notes}</p>
                  </div>
                )}

                {inspectRecord.attachment?.dataUrl && (
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-[#B8D4EE] dark:border-sky-800 bg-[#EFF6FC] dark:bg-sky-950/30 px-4 py-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <Paperclip className="w-4 h-4 text-[#0054A6] dark:text-sky-300 shrink-0" />
                      <span className="text-xs font-semibold truncate">{inspectRecord.attachment.fileName}</span>
                    </div>
                    <a
                      href={inspectRecord.attachment.dataUrl}
                      download={inspectRecord.attachment.fileName}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0054A6] dark:text-sky-300 hover:underline shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Unduh</span>
                    </a>
                  </div>
                )}

                {canVerify && (
                  <div className={`space-y-2.5 border-t pt-4 ${isDark ? 'border-slate-800' : 'border-[#DCE7F3]'}`}>
                    <div className="text-xs font-semibold uppercase tracking-wide">
                      Verifikasi Status
                    </div>
                    <input
                      type="text"
                      value={verifyNote}
                      onChange={(e) => setVerifyNote(e.target.value)}
                      placeholder="Catatan verifikasi..."
                      className={`w-full rounded-lg border px-3 py-2 text-xs outline-none ${inputSurface}`}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Sesuai')}
                        className="rounded-lg bg-[#00A651] hover:bg-[#008C44] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
                      >
                        Tandai Sesuai
                      </button>
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Selesai')}
                        className="rounded-lg bg-[#0054A6] hover:bg-[#003B73] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
                      >
                        Tandai Selesai
                      </button>
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Perlu Tindak Lanjut')}
                        className="rounded-lg border border-[#0054A6] text-[#0054A6] dark:text-sky-300 hover:bg-[#EFF6FC] dark:hover:bg-sky-950/40 px-3.5 py-2 text-xs font-semibold disabled:opacity-60 cursor-pointer"
                      >
                        Perlu Tindak Lanjut
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }
);
