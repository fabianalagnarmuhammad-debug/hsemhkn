import { forwardRef, useImperativeHandle, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Eye,
  FileDown,
  Lock,
  MapPin,
  MessageSquareWarning,
  Plus,
  Search,
  ShieldAlert,
  X,
  XCircle,
  Trash2,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import {
  HOSPITAL_HEALTH_UNITS,
  VIOLENCE_AREA_MITIGATION_ITEMS,
  VIOLENCE_AREA_SUBCATEGORY,
  VIOLENCE_CATEGORIES,
  computeHealthChecklistScore,
  createHealthChecklist,
  isViolenceRiskAreaRecord,
  resolveViolenceCategory,
  type ViolenceRiskCategory,
} from '../data/occupationalHealthConfig';
import type {
  ChecklistItem,
  HseRecord,
  RecordStatus,
  RiskLevel,
  SessionUser,
} from '../types/hse';
import {
  buildSingleHealthRecordReport,
  buildViolenceRiskAreaReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';

export interface ViolenceRiskAreaHandle {
  openCreateModal: (defaultCategory?: ViolenceRiskCategory) => void;
  openExportReport: () => void;
}

interface ViolenceRiskAreaSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, verificationNote: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

function formatDateId(isoDate?: string): string {
  if (!isoDate) return '-';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const ViolenceRiskAreaSection = forwardRef<
  ViolenceRiskAreaHandle,
  ViolenceRiskAreaSectionProps
>(function ViolenceRiskAreaSection(
  { user, theme, records, onCreateRecord, onDeleteRecord, onVerifyRecord, onOpenPrintReport },
  ref
) {
  const isDark = theme === 'dark';
  const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

  const violenceRecords = useMemo(
    () =>
      records
        .filter(isViolenceRiskAreaRecord)
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [records]
  );

  const ym = useYearMonthFilter(violenceRecords, (rec) => rec.date);

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ViolenceRiskCategory>('ALL');
  const [riskFilter, setRiskFilter] = useState<'ALL' | RiskLevel>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Form modal state
  const [formOpen, setFormOpen] = useState(false);
  const [category, setCategory] = useState<ViolenceRiskCategory>('Kekerasan Fisik & Agitasi Pasien');
  const [areaName, setAreaName] = useState('');
  const [location, setLocation] = useState(HOSPITAL_HEALTH_UNITS[0]);
  const [priorityTag, setPriorityTag] = useState('Code Grey Priority 1 · Layanan 24 Jam');
  const [riskLevel, setRiskLevel] = useState<RiskLevel>('Tinggi');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [pic, setPic] = useState(user.name);
  const [triggerDetail, setTriggerDetail] = useState('');
  const [mitigationNotes, setMitigationNotes] = useState('');
  const [checklist, setChecklist] = useState<ChecklistItem[]>(() =>
    createHealthChecklist(VIOLENCE_AREA_MITIGATION_ITEMS, true)
  );
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Detail modal state
  const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
  const [verifyNote, setVerifyNote] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !onDeleteRecord) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await onDeleteRecord(deleteTarget.id);
      if (inspectRecord?.id === deleteTarget.id) setInspectRecord(null);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus data.');
    } finally {
      setDeleting(false);
    }
  };

  const countsByCategory = useMemo(() => {
    const counts: Record<ViolenceRiskCategory, number> = {
      'Kekerasan Fisik & Agitasi Pasien': 0,
      'Kekerasan Verbal & Intimidasi': 0,
      'Gangguan Akses & Keamanan Area': 0,
    };
    for (const rec of violenceRecords) {
      counts[resolveViolenceCategory(rec)] += 1;
    }
    return counts;
  }, [violenceRecords]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ym.filtered.filter((rec) => {
      const cat = resolveViolenceCategory(rec);
      if (categoryFilter !== 'ALL' && cat !== categoryFilter) return false;
      if (riskFilter !== 'ALL' && (rec.riskLevel || 'Tinggi') !== riskFilter) return false;
      if (!q) return true;
      return [
        rec.code,
        rec.title,
        rec.location,
        rec.flowDetail ?? '',
        rec.rcaSummary ?? '',
        rec.notes ?? '',
        cat,
        rec.pic,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [ym.filtered, categoryFilter, riskFilter, searchQuery]);

  const openCreateModal = (defaultCategory?: ViolenceRiskCategory) => {
    setCategory(
      defaultCategory ??
        (categoryFilter !== 'ALL' ? categoryFilter : 'Kekerasan Fisik & Agitasi Pasien')
    );
    setAreaName('');
    setLocation(HOSPITAL_HEALTH_UNITS[0]);
    setPriorityTag('Code Grey Priority 1 · Layanan 24 Jam');
    setRiskLevel('Tinggi');
    setDate(new Date().toISOString().slice(0, 10));
    setPic(user.name);
    setTriggerDetail('');
    setMitigationNotes('');
    setChecklist(createHealthChecklist(VIOLENCE_AREA_MITIGATION_ITEMS, true));
    setFormError('');
    setFormOpen(true);
  };

  const openExportReport = () => {
    onOpenPrintReport(buildViolenceRiskAreaReport(filteredRecords, user.name));
  };

  useImperativeHandle(ref, () => ({
    openCreateModal,
    openExportReport,
  }));

  const formScore = useMemo(() => computeHealthChecklistScore(checklist), [checklist]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!areaName.trim() || !location.trim()) {
      setFormError('Nama area dan unit/lokasi rumah sakit wajib diisi.');
      return;
    }
    setSubmitting(true);
    setFormError('');
    try {
      const hasGap = formScore.findings.length > 0;
      await onCreateRecord({
        moduleId: 'k3_kesehatan_kerja',
        subCategory: VIOLENCE_AREA_SUBCATEGORY,
        title: areaName.trim(),
        flowDetail: priorityTag.trim() || 'Code Grey · Pemetaan Area Kekerasan',
        reportTitle: `Pemetaan Area Berpotensi Kekerasan — ${areaName.trim()}`,
        location: location.trim(),
        date,
        pic: pic.trim() || user.name,
        assigneeUnit: 'FMSGA',
        riskLevel,
        status: hasGap ? 'Perlu Tindak Lanjut' : 'Sesuai',
        documentRef: category,
        rcaSummary:
          triggerDetail.trim() || `Potensi ${category} pada ${location.trim()}.`,
        checklist: checklist.map((c) => ({
          id: c.id,
          label: c.label,
          checked: c.checked,
          note: c.note?.trim() || undefined,
        })),
        notes:
          mitigationNotes.trim() ||
          (hasGap
            ? `${formScore.findings.length} kontrol mitigasi Code Grey memerlukan tindak lanjut.`
            : 'Seluruh 6 kontrol mitigasi pencegahan kekerasan di tempat kerja aktif.'),
      });
      setFormOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal menyimpan pemetaan area berpotensi kekerasan.'
      );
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

  return (
    <div className="space-y-4">
      {/* Intro Banner + 3 Violence Risk Category Cards */}
      <div
        className={`rounded-xl border px-5 py-4 space-y-3.5 ${
          isDark
            ? 'bg-[#0F2440] border-sky-800/70 text-slate-100'
            : 'bg-[#EFF6FC] border-[#B8D4EE] text-[#003B73]'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0054A6] dark:text-sky-300">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>Daftar Area Berpotensi Kekerasan (Workplace Violence &amp; Mitigasi Code Grey)</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openExportReport}
              className={`min-h-[38px] px-3.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                isDark
                  ? 'border-sky-700 bg-slate-900 text-sky-200 hover:bg-slate-800'
                  : 'border-[#B8D4EE] bg-white text-[#0054A6] hover:bg-sky-50'
              }`}
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Export Daftar Area</span>
            </button>
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="min-h-[38px] px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Area Kekerasan</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {VIOLENCE_CATEGORIES.map((item) => {
            const active = categoryFilter === item.category;
            const Icon =
              item.category === 'Kekerasan Fisik & Agitasi Pasien'
                ? ShieldAlert
                : item.category === 'Kekerasan Verbal & Intimidasi'
                  ? MessageSquareWarning
                  : Lock;
            return (
              <button
                key={item.category}
                type="button"
                onClick={() =>
                  setCategoryFilter((prev) => (prev === item.category ? 'ALL' : item.category))
                }
                className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0054A6] text-white border-[#0054A6]'
                    : isDark
                      ? 'bg-[#0C1A2E] border-slate-800 text-slate-100 hover:border-sky-500/60'
                      : 'bg-white border-[#DCE7F3] text-slate-900 hover:border-[#0054A6]/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-emerald-300' : 'text-[#0054A6] dark:text-sky-400'
                      }`}
                    />
                    <span>{item.shortLabel}</span>
                  </span>
                  <span
                    className={`font-mono text-xs font-bold tabular-nums ${
                      active ? 'text-emerald-200' : 'text-[#00A651] dark:text-emerald-400'
                    }`}
                  >
                    {countsByCategory[item.category]} Area
                  </span>
                </div>
                <p
                  className={`text-[11px] mt-1.5 leading-relaxed ${
                    active ? 'text-sky-100/90' : subtleText
                  }`}
                >
                  {item.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filter Bar */}
      <div className={`rounded-xl border p-3.5 flex flex-col lg:flex-row lg:items-center gap-3 ${cardSurface}`}>
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            'ALL',
            'Kekerasan Fisik & Agitasi Pasien',
            'Kekerasan Verbal & Intimidasi',
            'Gangguan Akses & Keamanan Area',
          ] as Array<'ALL' | ViolenceRiskCategory>).map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#0054A6] text-white'
                    : isDark
                      ? 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
                      : 'bg-[#F3F8FC] text-slate-600 hover:bg-[#E4F0FA] hover:text-[#0054A6]'
                }`}
              >
                {cat === 'ALL'
                  ? 'Semua Kategori'
                  : cat === 'Kekerasan Fisik & Agitasi Pasien'
                    ? 'Fisik & Agitasi'
                    : cat === 'Kekerasan Verbal & Intimidasi'
                      ? 'Verbal & Intimidasi'
                      : 'Akses & Keamanan'}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
          <YearMonthFilter
            idPrefix="violence-risk-area"
            year={ym.year}
            month={ym.month}
            onYearChange={ym.setYear}
            onMonthChange={ym.setMonth}
            years={ym.years}
            yearCounts={ym.yearCounts}
            totalCount={ym.totalCount}
            shownCount={filteredRecords.length}
            countNoun="area"
          />
          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value as 'ALL' | RiskLevel)}
            aria-label="Filter tingkat risiko kekerasan"
            className={`h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
          >
            <option value="ALL">Semua Tingkat Risiko</option>
            <option value="Kritis">Risiko Kritis</option>
            <option value="Tinggi">Risiko Tinggi</option>
            <option value="Sedang">Risiko Sedang</option>
            <option value="Rendah">Risiko Rendah</option>
          </select>

          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari area, pemicu kekerasan, mitigasi..."
              className={`w-full h-9 pl-9 pr-3 rounded-lg border text-xs outline-none ${inputSurface}`}
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className={`rounded-xl border overflow-hidden ${cardSurface}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[940px] text-xs">
            <thead>
              <tr
                className={`border-b text-[11px] font-semibold uppercase tracking-wide ${
                  isDark
                    ? 'bg-slate-900/70 border-slate-800 text-slate-300'
                    : 'bg-[#F4F9FD] border-[#DCE7F3] text-[#003B73]'
                }`}
              >
                <th className="py-3 px-4">Kode</th>
                <th className="py-3 px-3">Kategori Potensi</th>
                <th className="py-3 px-3">Area &amp; Unit RS</th>
                <th className="py-3 px-3">Identifikasi Potensi &amp; Mitigasi</th>
                <th className="py-3 px-3">Tingkat</th>
                <th className="py-3 px-3">Kontrol Code Grey</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className={isDark ? 'divide-y divide-slate-800' : 'divide-y divide-[#EDF3F9]'}>
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 px-4 text-center">
                    <p className={`text-sm font-medium ${subtleText}`}>
                      Belum ada data area berpotensi kekerasan.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => {
                  const cat = resolveViolenceCategory(rec);
                  const score = computeHealthChecklistScore(rec.checklist);
                  const risk = rec.riskLevel || 'Tinggi';

                  return (
                    <tr
                      key={rec.id}
                      className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-[#F7FBFF]'}
                    >
                      <td className="py-3 px-4 font-mono font-semibold text-[#0054A6] dark:text-sky-300 whitespace-nowrap">
                        {rec.code}
                      </td>
                      <td className="py-3 px-3 font-semibold text-[#0054A6] dark:text-sky-300">
                        {cat}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold">{rec.title}</div>
                        <div className={`text-[11px] mt-0.5 flex items-center gap-1 ${subtleText}`}>
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span>{rec.location}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 max-w-[270px]">
                        <p className={`line-clamp-2 leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                          {rec.rcaSummary || rec.notes || '-'}
                        </p>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap font-semibold">
                        <span
                          className={
                            risk === 'Kritis' || risk === 'Tinggi'
                              ? 'text-rose-600 dark:text-rose-400'
                              : risk === 'Sedang'
                                ? 'text-amber-600 dark:text-amber-300'
                                : 'text-[#00A651] dark:text-emerald-400'
                          }
                        >
                          {risk}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono whitespace-nowrap tabular-nums">
                        {score.total > 0 ? (
                          <span
                            className={`font-semibold ${
                              score.pct === 100
                                ? 'text-[#00A651] dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-300'
                            }`}
                          >
                            {score.passed}/{score.total} Aktif
                          </span>
                        ) : (
                          <span className={subtleText}>Terpetakan</span>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap font-semibold">
                        <span
                          className={
                            rec.status === 'Sesuai' || rec.status === 'Selesai'
                              ? 'text-[#00A651] dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-300'
                          }
                        >
                          {rec.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setInspectRecord(rec);
                              setVerifyNote(rec.verificationNote ?? '');
                            }}
                            className={`h-8 px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                              isDark
                                ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                                : 'border-[#CBDCEB] text-[#0054A6] hover:bg-[#EFF6FC]'
                            }`}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Detail</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPrintReport(
                                buildSingleHealthRecordReport(
                                  `Area Berpotensi Kekerasan (${cat})`,
                                  rec,
                                  user.name
                                )
                              )
                            }
                            aria-label={`Export area kekerasan ${rec.code}`}
                            className={`h-8 w-8 rounded-md border inline-flex items-center justify-center cursor-pointer ${
                              isDark
                                ? 'border-slate-700 text-emerald-300 hover:bg-slate-800'
                                : 'border-[#CBDCEB] text-[#00A651] hover:bg-emerald-50'
                            }`}
                          >
                            <FileDown className="w-3.5 h-3.5" />
                          </button>
                          {onDeleteRecord && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError(null);
                                setDeleteTarget(rec);
                              }}
                              aria-label={`Hapus ${rec.code}`}
                              className={`h-8 px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                isDark
                                  ? 'border-red-800 text-red-300 hover:bg-red-950/40'
                                  : 'border-red-200 text-red-600 hover:bg-red-50'
                              }`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Hapus</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CREATE MODAL */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Tambah Area Berpotensi Kekerasan"
        >
          <div className={`rounded-2xl border w-full max-w-2xl shadow-2xl my-auto overflow-hidden ${cardSurface}`}>
            <div
              className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
                isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'
              }`}
            >
              <div>
                <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                  Kesehatan Kerja · Pemetaan Area Berpotensi Kekerasan (Code Grey)
                </p>
                <h3 className="font-display font-bold text-lg">Tambah Area Berpotensi Kekerasan</h3>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Tutup modal"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
              {formError && (
                <div className="text-xs font-medium text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-lg px-3.5 py-2.5 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Kategori Potensi Kekerasan *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {VIOLENCE_CATEGORIES.map((item) => {
                    const active = category === item.category;
                    return (
                      <button
                        key={item.category}
                        type="button"
                        onClick={() => setCategory(item.category)}
                        className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#0054A6] text-white border-[#0054A6]'
                            : isDark
                              ? 'bg-slate-900 border-slate-700 text-slate-200 hover:border-sky-500'
                              : 'bg-white border-[#CBDCEB] text-slate-800 hover:border-[#0054A6]'
                        }`}
                      >
                        <div className="text-xs font-bold">{item.shortLabel}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Nama Area / Titik Rawan *</label>
                  <input
                    type="text"
                    required
                    value={areaName}
                    onChange={(e) => setAreaName(e.target.value)}
                    placeholder="Contoh: Ruang Tunggu IGD & Konter Triase Malam"
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Unit / Lokasi Rumah Sakit *</label>
                  <input
                    type="text"
                    list="vio-units-list"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  />
                  <datalist id="vio-units-list">
                    {HOSPITAL_HEALTH_UNITS.map((u) => (
                      <option key={u} value={u} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Tingkat Risiko</label>
                  <select
                    value={riskLevel}
                    onChange={(e) => setRiskLevel(e.target.value as RiskLevel)}
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  >
                    <option value="Kritis">Kritis</option>
                    <option value="Tinggi">Tinggi</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Rendah">Rendah</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Tanggal Kajian *</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className={`w-full h-9 px-3 rounded-lg border text-xs font-mono outline-none ${inputSurface}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">PIC / Petugas</label>
                  <input
                    type="text"
                    value={pic}
                    onChange={(e) => setPic(e.target.value)}
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Prioritas &amp; Shift Layanan</label>
                <input
                  type="text"
                  value={priorityTag}
                  onChange={(e) => setPriorityTag(e.target.value)}
                  placeholder="Contoh: Code Grey Priority 1 · Layanan 24 Jam"
                  className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Identifikasi Potensi &amp; Pemicu Kekerasan *
                </label>
                <textarea
                  rows={2}
                  required
                  value={triggerDetail}
                  onChange={(e) => setTriggerDetail(e.target.value)}
                  placeholder="Contoh: Pasien/keluarga agitasi pada jam sibuk IGD, konflik antrean/penjaminan, atau akses jam besuk malam..."
                  className={`w-full p-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                />
              </div>

              {/* 6-Point Mitigation Checklist */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold">
                    Verifikasi Kontrol Mitigasi Kekerasan (Code Grey)
                  </label>
                  <span className="font-mono text-xs font-bold text-[#00A651] dark:text-emerald-400 tabular-nums">
                    {formScore.passed}/{formScore.total} Aktif
                  </span>
                </div>
                <div className="space-y-2">
                  {checklist.map((item, idx) => {
                    const tpl = VIOLENCE_AREA_MITIGATION_ITEMS[idx];
                    return (
                      <div
                        key={item.id}
                        className={`rounded-xl border p-3 space-y-2 ${
                          item.checked
                            ? isDark
                              ? 'bg-slate-900/60 border-slate-800'
                              : 'bg-[#F8FBFE] border-[#DCE7F3]'
                            : isDark
                              ? 'bg-amber-950/20 border-amber-800/60'
                              : 'bg-amber-50/70 border-amber-200'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold">
                              {idx + 1}. {item.label}
                            </p>
                            {tpl && <p className={`text-[11px] mt-0.5 ${subtleText}`}>{tpl.criterion}</p>}
                          </div>
                          <div className="inline-flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setChecklist((prev) =>
                                  prev.map((c, i) => (i === idx ? { ...c, checked: true } : c))
                                )
                              }
                              className={`h-7 px-2.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                item.checked
                                  ? 'bg-[#00A651] text-white'
                                  : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              <Check className="w-3 h-3" />
                              <span>Aktif</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setChecklist((prev) =>
                                  prev.map((c, i) => (i === idx ? { ...c, checked: false } : c))
                                )
                              }
                              className={`h-7 px-2.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                !item.checked
                                  ? 'bg-[#003B73] text-white'
                                  : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              <XCircle className="w-3 h-3" />
                              <span>Belum</span>
                            </button>
                          </div>
                        </div>
                        {!item.checked && (
                          <input
                            type="text"
                            value={item.note ?? ''}
                            onChange={(e) =>
                              setChecklist((prev) =>
                                prev.map((c, i) => (i === idx ? { ...c, note: e.target.value } : c))
                              )
                            }
                            placeholder="Rencana perbaikan / instalasi perangkat mitigasi..."
                            className={`w-full h-8 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Langkah Mitigasi &amp; Pengendalian yang Diterapkan
                </label>
                <textarea
                  rows={2}
                  value={mitigationNotes}
                  onChange={(e) => setMitigationNotes(e.target.value)}
                  placeholder="Contoh: Panic button terhubung pos sekuriti, CCTV 24 jam, sekuriti standby di IGD, dan pelatihan komunikasi de-eskalasi."
                  className={`w-full p-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="min-h-[38px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[38px] px-5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Pemetaan Area'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DETAIL MODAL */}
      {inspectRecord && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={`Detail Area Kekerasan ${inspectRecord.code}`}
        >
          <div className={`rounded-2xl border w-full max-w-2xl shadow-2xl my-auto overflow-hidden ${cardSurface}`}>
            <div
              className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
                isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'
              }`}
            >
              <div>
                <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                  {inspectRecord.code} · {resolveViolenceCategory(inspectRecord)} · Risiko{' '}
                  {inspectRecord.riskLevel || 'Tinggi'}
                </p>
                <h3 className="font-display font-bold text-base mt-0.5">{inspectRecord.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectRecord(null)}
                aria-label="Tutup detail"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <p className={subtleText}>Unit / Lokasi</p>
                  <p className="font-semibold mt-0.5">{inspectRecord.location}</p>
                </div>
                <div>
                  <p className={subtleText}>Tanggal Kajian</p>
                  <p className="font-mono font-semibold mt-0.5">{formatDateId(inspectRecord.date)}</p>
                </div>
                <div>
                  <p className={subtleText}>PIC Kajian</p>
                  <p className="font-semibold mt-0.5">{inspectRecord.pic}</p>
                </div>
                <div>
                  <p className={subtleText}>Status</p>
                  <p className="font-semibold text-[#00A651] dark:text-emerald-400 mt-0.5">
                    {inspectRecord.status}
                  </p>
                </div>
              </div>

              {inspectRecord.rcaSummary && (
                <div
                  className={`rounded-xl border p-3 ${
                    isDark ? 'border-slate-800 bg-slate-900/60' : 'border-[#DCE7F3] bg-[#F8FBFE]'
                  }`}
                >
                  <p className={`text-[11px] font-semibold ${subtleText}`}>
                    Identifikasi Potensi &amp; Pemicu Kekerasan
                  </p>
                  <p className="mt-0.5 leading-relaxed">{inspectRecord.rcaSummary}</p>
                </div>
              )}

              {inspectRecord.checklist && inspectRecord.checklist.length > 0 && (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-[#DCE7F3] dark:border-slate-800 rounded-xl overflow-hidden">
                  {inspectRecord.checklist.map((item, idx) => (
                    <div key={item.id} className="px-3.5 py-2.5 flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium">
                          {idx + 1}. {item.label}
                        </p>
                        {item.note && <p className={`text-[11px] mt-0.5 ${subtleText}`}>{item.note}</p>}
                      </div>
                      <span
                        className={`font-semibold whitespace-nowrap ${
                          item.checked
                            ? 'text-[#00A651] dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-300'
                        }`}
                      >
                        {item.checked ? 'Aktif' : 'Perlu Tindak Lanjut'}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {inspectRecord.notes && (
                <div>
                  <p className={`text-[11px] font-semibold ${subtleText}`}>
                    Langkah Mitigasi &amp; Pengendalian
                  </p>
                  <p className="mt-1 leading-relaxed">{inspectRecord.notes}</p>
                </div>
              )}

              {canVerify && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <input
                    type="text"
                    value={verifyNote}
                    onChange={(e) => setVerifyNote(e.target.value)}
                    placeholder="Catatan verifikasi pengendalian Code Grey..."
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenPrintReport(
                          buildSingleHealthRecordReport(
                            `Area Berpotensi Kekerasan (${resolveViolenceCategory(inspectRecord)})`,
                            inspectRecord,
                            user.name
                          )
                        )
                      }
                      className="min-h-[36px] px-3.5 rounded-lg border border-[#0054A6]/30 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      <span>Export Lembar Area</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Perlu Tindak Lanjut')}
                        className="min-h-[36px] px-3.5 rounded-lg border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 text-xs font-semibold cursor-pointer disabled:opacity-60"
                      >
                        Perlu Tindak Lanjut
                      </button>
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Sesuai')}
                        className="min-h-[36px] px-4 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Verifikasi Mitigasi</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
              {onDeleteRecord && (
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError(null);
                      setDeleteTarget(inspectRecord);
                    }}
                    className="min-h-[38px] px-3.5 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-700 dark:text-red-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus Data Ini
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {deleteError && (
        <p className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-medium text-red-700 dark:text-red-300">
          {deleteError}
        </p>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        itemName={deleteTarget ? deleteTarget.reportTitle || deleteTarget.title : ''}
        itemDetail={deleteTarget ? deleteTarget.code : undefined}
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
});
