import { forwardRef, useImperativeHandle, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Eye,
  FileDown,
  Globe,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  DISASTER_LOCATIONS,
  HVA_HAZARD_GROUPS,
  HVA_SCORE_FACTORS,
  HVA_SUBCATEGORY,
  computeHvaRelativeRisk,
  encodeHvaScoresToChecklist,
  extractHvaScoresFromRecord,
  isHvaRecord,
  resolveHvaHazardGroup,
  resolveHvaScope,
  type HvaHazardGroup,
  type HvaScope,
  type HvaScores,
} from '../data/emergencyDisasterConfig';
import type { HseRecord, RecordStatus, SessionUser } from '../types/hse';
import {
  buildHvaMatrixReport,
  buildSingleHvaReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';

export interface HvaAnalysisHandle {
  openCreateModal: (defaultScope?: HvaScope) => void;
  openExportReport: () => void;
}

interface HvaAnalysisSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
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

const DEFAULT_HVA_SCORES: HvaScores = {
  probability: 2,
  humanImpact: 2,
  propertyImpact: 2,
  businessImpact: 2,
  preparedness: 1,
  internalResponse: 1,
  externalResponse: 2,
};

export const HvaAnalysisSection = forwardRef<HvaAnalysisHandle, HvaAnalysisSectionProps>(
  function HvaAnalysisSection(
    { user, theme, records, onCreateRecord, onVerifyRecord, onOpenPrintReport },
    ref
  ) {
    const isDark = theme === 'dark';
    const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

    const hvaRecords = useMemo(
      () =>
        records
          .filter(isHvaRecord)
          .sort(
            (a, b) =>
              (b.numericValue ?? 0) - (a.numericValue ?? 0) ||
              b.date.localeCompare(a.date) ||
              b.createdAt.localeCompare(a.createdAt)
          ),
      [records]
    );

    const [scopeFilter, setScopeFilter] = useState<'ALL' | HvaScope>('ALL');
    const [groupFilter, setGroupFilter] = useState<'ALL' | HvaHazardGroup>('ALL');
    const [searchQuery, setSearchQuery] = useState('');

    // Form state
    const [formOpen, setFormOpen] = useState(false);
    const [scope, setScope] = useState<HvaScope>('Eksternal');
    const [hazardGroup, setHazardGroup] = useState<HvaHazardGroup>('Bencana Alam (Natural)');
    const [hazardTitle, setHazardTitle] = useState('');
    const [location, setLocation] = useState(DISASTER_LOCATIONS[0]);
    const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [pic, setPic] = useState(user.name);
    const [scores, setScores] = useState<HvaScores>(DEFAULT_HVA_SCORES);
    const [vulnerabilityDetail, setVulnerabilityDetail] = useState('');
    const [mitigationPlan, setMitigationPlan] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');

    // Detail modal state
    const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
    const [verifyNote, setVerifyNote] = useState('');
    const [verifying, setVerifying] = useState(false);

    const summary = useMemo(() => {
      let internalCount = 0;
      let externalCount = 0;
      let highRiskCount = 0;
      for (const rec of hvaRecords) {
        if (resolveHvaScope(rec) === 'Internal') internalCount += 1;
        else externalCount += 1;
        if ((rec.numericValue ?? 0) >= 40 || rec.riskLevel === 'Kritis' || rec.riskLevel === 'Tinggi') {
          highRiskCount += 1;
        }
      }
      return { internalCount, externalCount, highRiskCount };
    }, [hvaRecords]);

    const filteredRecords = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return hvaRecords.filter((rec) => {
        if (scopeFilter !== 'ALL' && resolveHvaScope(rec) !== scopeFilter) return false;
        if (groupFilter !== 'ALL' && resolveHvaHazardGroup(rec) !== groupFilter) return false;
        if (!q) return true;
        return [
          rec.code,
          rec.title,
          rec.location,
          rec.documentRef ?? '',
          rec.flowDetail ?? '',
          rec.rcaSummary ?? '',
          rec.notes ?? '',
          rec.pic,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      });
    }, [hvaRecords, scopeFilter, groupFilter, searchQuery]);

    const openCreateModal = (defaultScope?: HvaScope) => {
      setScope(defaultScope ?? (scopeFilter !== 'ALL' ? scopeFilter : 'Eksternal'));
      setHazardGroup('Bencana Alam (Natural)');
      setHazardTitle('');
      setLocation(DISASTER_LOCATIONS[0]);
      setDate(new Date().toISOString().slice(0, 10));
      setPic(user.name);
      setScores({ ...DEFAULT_HVA_SCORES });
      setVulnerabilityDetail('');
      setMitigationPlan('');
      setFormError('');
      setFormOpen(true);
    };

    const openExportReport = () => {
      onOpenPrintReport(buildHvaMatrixReport(filteredRecords, user.name));
    };

    useImperativeHandle(ref, () => ({
      openCreateModal,
      openExportReport,
    }));

    const liveCalc = useMemo(() => computeHvaRelativeRisk(scores), [scores]);

    const handleSubmit = async (e: FormEvent) => {
      e.preventDefault();
      if (!hazardTitle.trim() || !location.trim()) {
        setFormError('Nama bahaya/bencana dan lokasi terdampak wajib diisi.');
        return;
      }
      setSubmitting(true);
      setFormError('');
      try {
        const calc = computeHvaRelativeRisk(scores);
        await onCreateRecord({
          moduleId: 'k3_kedaruratan_bencana',
          subCategory: HVA_SUBCATEGORY,
          title: hazardTitle.trim(),
          flowDetail: hazardGroup,
          reportTitle: `Analisis HVA (${scope}) — ${hazardTitle.trim()}`,
          location: location.trim(),
          date,
          pic: pic.trim() || user.name,
          assigneeUnit: 'QR',
          riskLevel: calc.riskLevel,
          numericValue: calc.relativeRiskPct,
          numericTarget: 100,
          numericUnit: '%',
          status: calc.relativeRiskPct >= 50 ? 'Perlu Tindak Lanjut' : 'Sesuai',
          documentRef: scope,
          rcaSummary:
            vulnerabilityDetail.trim() ||
            `Analisis kerentanan bahaya ${scope.toLowerCase()} kategori ${hazardGroup} di ${location.trim()}.`,
          checklist: encodeHvaScoresToChecklist(scores),
          notes:
            mitigationPlan.trim() ||
            `Skor Relative Risk HVA ${calc.relativeRiskPct}% (${calc.riskLevel}) — rencana mitigasi terdokumentasi.`,
        });
        setFormOpen(false);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan analisis HVA.');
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
        {/* Banner + Internal/External Scope Cards */}
        <div
          className={`rounded-xl border px-5 py-4 space-y-3.5 ${
            isDark
              ? 'bg-[#0F2440] border-sky-800/70 text-slate-100'
              : 'bg-[#EFF6FC] border-[#B8D4EE] text-[#003B73]'
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0054A6] dark:text-sky-300">
              <Activity className="w-4 h-4 shrink-0" />
              <span>Identifikasi Risiko Bencana Internal &amp; Eksternal — Formulir &amp; Matriks HVA</span>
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
                <span>Export Matriks HVA</span>
              </button>
              <button
                type="button"
                onClick={() => openCreateModal()}
                className="min-h-[38px] px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Input Analisis HVA</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => setScopeFilter((prev) => (prev === 'Internal' ? 'ALL' : 'Internal'))}
              className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                scopeFilter === 'Internal'
                  ? 'bg-[#0054A6] text-white border-[#0054A6]'
                  : isDark
                    ? 'bg-[#0C1A2E] border-slate-800 text-slate-100 hover:border-sky-500/60'
                    : 'bg-white border-[#DCE7F3] text-slate-900 hover:border-[#0054A6]/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                  <Building2
                    className={`w-4 h-4 shrink-0 ${
                      scopeFilter === 'Internal' ? 'text-emerald-300' : 'text-[#0054A6] dark:text-sky-400'
                    }`}
                  />
                  <span>Risiko Bencana Internal</span>
                </span>
                <span
                  className={`font-mono text-xs font-bold tabular-nums ${
                    scopeFilter === 'Internal' ? 'text-emerald-200' : 'text-[#00A651] dark:text-emerald-400'
                  }`}
                >
                  {summary.internalCount} Bahaya
                </span>
              </div>
              <p
                className={`text-[11px] mt-1.5 leading-relaxed ${
                  scopeFilter === 'Internal' ? 'text-sky-100/90' : subtleText
                }`}
              >
                Kegagalan utilitas listrik/air/gas medis, kebakaran internal, tumpahan Hazmat/B3, dan gangguan SIMRS.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setScopeFilter((prev) => (prev === 'Eksternal' ? 'ALL' : 'Eksternal'))}
              className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                scopeFilter === 'Eksternal'
                  ? 'bg-[#0054A6] text-white border-[#0054A6]'
                  : isDark
                    ? 'bg-[#0C1A2E] border-slate-800 text-slate-100 hover:border-sky-500/60'
                    : 'bg-white border-[#DCE7F3] text-slate-900 hover:border-[#0054A6]/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                  <Globe
                    className={`w-4 h-4 shrink-0 ${
                      scopeFilter === 'Eksternal' ? 'text-emerald-300' : 'text-[#0054A6] dark:text-sky-400'
                    }`}
                  />
                  <span>Risiko Bencana Eksternal</span>
                </span>
                <span
                  className={`font-mono text-xs font-bold tabular-nums ${
                    scopeFilter === 'Eksternal' ? 'text-emerald-200' : 'text-[#00A651] dark:text-emerald-400'
                  }`}
                >
                  {summary.externalCount} Bahaya
                </span>
              </div>
              <p
                className={`text-[11px] mt-1.5 leading-relaxed ${
                  scopeFilter === 'Eksternal' ? 'text-sky-100/90' : subtleText
                }`}
              >
                Gempa bumi, banjir ekstrem, wabah/KLB penyakit menular, serta insiden korban massal (MCI).
              </p>
            </button>

            <div
              className={`rounded-xl border p-3.5 ${
                isDark ? 'bg-[#0C1A2E] border-slate-800 text-slate-100' : 'bg-white border-[#DCE7F3] text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500" />
                  <span>Prioritas Mitigasi (≥ 40%)</span>
                </span>
                <span className="font-mono text-xs font-bold tabular-nums text-rose-600 dark:text-rose-400">
                  {summary.highRiskCount} Top Risk
                </span>
              </div>
              <p className={`text-[11px] mt-1.5 leading-relaxed ${subtleText}`}>
                Bahaya dengan Relative Risk tinggi/kritis menjadi dasar skenario Disaster Drill tahunan MHKN.
              </p>
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className={`rounded-xl border p-3.5 flex flex-col lg:flex-row lg:items-center gap-3 ${cardSurface}`}>
          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', 'Internal', 'Eksternal'] as Array<'ALL' | HvaScope>).map((sc) => {
              const active = scopeFilter === sc;
              return (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setScopeFilter(sc)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#0054A6] text-white'
                      : isDark
                        ? 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
                        : 'bg-[#F3F8FC] text-slate-600 hover:bg-[#E4F0FA] hover:text-[#0054A6]'
                  }`}
                >
                  {sc === 'ALL' ? 'Semua Lingkup' : `Bencana ${sc}`}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 lg:ml-auto">
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value as 'ALL' | HvaHazardGroup)}
              aria-label="Filter kelompok bahaya HVA"
              className={`h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
            >
              <option value="ALL">Semua Kelompok Bahaya</option>
              {HVA_HAZARD_GROUPS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>

            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari jenis bahaya, lokasi, mitigasi..."
                className={`w-full h-9 pl-9 pr-3 rounded-lg border text-xs outline-none ${inputSurface}`}
              />
            </div>
          </div>
        </div>

        {/* HVA Matrix Table */}
        <div className={`rounded-xl border overflow-hidden ${cardSurface}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[980px] text-xs">
              <thead>
                <tr
                  className={`border-b text-[11px] font-semibold uppercase tracking-wide ${
                    isDark
                      ? 'bg-slate-900/70 border-slate-800 text-slate-300'
                      : 'bg-[#F4F9FD] border-[#DCE7F3] text-[#003B73]'
                  }`}
                >
                  <th className="py-3 px-4">Kode</th>
                  <th className="py-3 px-3">Lingkup</th>
                  <th className="py-3 px-3">Jenis Bahaya &amp; Kelompok</th>
                  <th className="py-3 px-3 text-center">Prob</th>
                  <th className="py-3 px-3 text-center">Dampak (M/P/L)</th>
                  <th className="py-3 px-3 text-center">Kesiapan (P/I/E)</th>
                  <th className="py-3 px-3 text-center">Relative Risk</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className={isDark ? 'divide-y divide-slate-800' : 'divide-y divide-[#EDF3F9]'}>
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 px-4 text-center">
                      <p className={`text-sm font-medium ${subtleText}`}>
                        Belum ada data analisis HVA sesuai filter.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((rec) => {
                    const recScope = resolveHvaScope(rec);
                    const recGroup = resolveHvaHazardGroup(rec);
                    const recScores = extractHvaScoresFromRecord(rec);
                    const hasEncodedChecklist =
                      rec.checklist?.some((c) => c.id === 'hva-prob') ?? false;
                    const riskPct =
                      typeof rec.numericValue === 'number'
                        ? rec.numericValue
                        : hasEncodedChecklist
                          ? computeHvaRelativeRisk(recScores).relativeRiskPct
                          : null;

                    return (
                      <tr
                        key={rec.id}
                        className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-[#F7FBFF]'}
                      >
                        <td className="py-3 px-4 font-mono font-semibold text-[#0054A6] dark:text-sky-300 whitespace-nowrap">
                          {rec.code}
                        </td>
                        <td className="py-3 px-3 font-semibold whitespace-nowrap text-[#0054A6] dark:text-sky-300">
                          {recScope}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold">{rec.title}</div>
                          <div className={`text-[11px] mt-0.5 ${subtleText}`}>
                            {recGroup} · {rec.location}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center font-mono font-semibold tabular-nums">
                          {hasEncodedChecklist ? `${recScores.probability}/3` : '-'}
                        </td>
                        <td className="py-3 px-3 text-center font-mono tabular-nums">
                          {hasEncodedChecklist
                            ? `${recScores.humanImpact} / ${recScores.propertyImpact} / ${recScores.businessImpact}`
                            : '-'}
                        </td>
                        <td className="py-3 px-3 text-center font-mono tabular-nums">
                          {hasEncodedChecklist
                            ? `${recScores.preparedness} / ${recScores.internalResponse} / ${recScores.externalResponse}`
                            : '-'}
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <div
                            className={`font-mono font-bold tabular-nums ${
                              (riskPct ?? 0) >= 60 || rec.riskLevel === 'Kritis'
                                ? 'text-rose-600 dark:text-rose-400'
                                : (riskPct ?? 0) >= 40 || rec.riskLevel === 'Tinggi'
                                  ? 'text-amber-600 dark:text-amber-300'
                                  : 'text-[#00A651] dark:text-emerald-400'
                            }`}
                          >
                            {riskPct !== null ? `${riskPct}%` : '-'} · {rec.riskLevel || 'Sedang'}
                          </div>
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
                              onClick={() => onOpenPrintReport(buildSingleHvaReport(rec, user.name))}
                              aria-label={`Export HVA ${rec.code}`}
                              className={`h-8 w-8 rounded-md border inline-flex items-center justify-center cursor-pointer ${
                                isDark
                                  ? 'border-slate-700 text-emerald-300 hover:bg-slate-800'
                                  : 'border-[#CBDCEB] text-[#00A651] hover:bg-emerald-50'
                              }`}
                            >
                              <FileDown className="w-3.5 h-3.5" />
                            </button>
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

        {/* CREATE HVA FORM MODAL */}
        {formOpen && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label="Input Analisis HVA"
          >
            <div className={`rounded-2xl border w-full max-w-2xl shadow-2xl my-auto overflow-hidden ${cardSurface}`}>
              <div
                className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
                  isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'
                }`}
              >
                <div>
                  <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                    Hazard Vulnerability Analysis (HVA) · Internal &amp; Eksternal
                  </p>
                  <h3 className="font-display font-bold text-lg">Input Identifikasi Risiko Bencana</h3>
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Lingkup Bencana *</label>
                    <div className="grid grid-cols-2 gap-2">
                      {(['Internal', 'Eksternal'] as HvaScope[]).map((sc) => (
                        <button
                          key={sc}
                          type="button"
                          onClick={() => setScope(sc)}
                          className={`h-9 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                            scope === sc
                              ? 'bg-[#0054A6] text-white border-[#0054A6]'
                              : isDark
                                ? 'bg-slate-900 border-slate-700 text-slate-300'
                                : 'bg-white border-[#CBDCEB] text-slate-700 hover:border-[#0054A6]'
                          }`}
                        >
                          Bencana {sc}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Kelompok Bahaya *</label>
                    <select
                      value={hazardGroup}
                      onChange={(e) => setHazardGroup(e.target.value as HvaHazardGroup)}
                      className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                    >
                      {HVA_HAZARD_GROUPS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Jenis Bahaya / Bencana *</label>
                    <input
                      type="text"
                      required
                      value={hazardTitle}
                      onChange={(e) => setHazardTitle(e.target.value)}
                      placeholder="Contoh: Gempa Bumi / Gangguan Gas Medis O2 / Wabah"
                      className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Area / Lokasi Terdampak *</label>
                    <input
                      type="text"
                      list="hva-locs-list"
                      required
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                    />
                    <datalist id="hva-locs-list">
                      {DISASTER_LOCATIONS.map((loc) => (
                        <option key={loc} value={loc} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Tanggal Kajian HVA *</label>
                    <input
                      type="date"
                      required
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className={`w-full h-9 px-3 rounded-lg border text-xs font-mono outline-none ${inputSurface}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">PIC Penyusun</label>
                    <input
                      type="text"
                      value={pic}
                      onChange={(e) => setPic(e.target.value)}
                      className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                    />
                  </div>
                </div>

                {/* Live HVA Scoring Matrix (0–3) */}
                <div
                  className={`rounded-xl border p-4 space-y-3 ${
                    isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-[#F8FBFE] border-[#DCE7F3]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                    <div>
                      <p className="text-xs font-bold text-[#0054A6] dark:text-sky-300">
                        Skoring Matriks HVA (Skala 0 – 3)
                      </p>
                      <p className={`text-[11px] ${subtleText}`}>
                        Relative Risk dihitung otomatis sesuai formula HVA rumah sakit.
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                        Hasil Relative Risk
                      </span>
                      <span
                        className={`font-mono text-lg font-bold tabular-nums ${
                          liveCalc.relativeRiskPct >= 60
                            ? 'text-rose-600 dark:text-rose-400'
                            : liveCalc.relativeRiskPct >= 40
                              ? 'text-amber-600 dark:text-amber-300'
                              : 'text-[#00A651] dark:text-emerald-400'
                        }`}
                      >
                        {liveCalc.relativeRiskPct}% ({liveCalc.riskLevel})
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {HVA_SCORE_FACTORS.map((factor) => {
                      const val = scores[factor.key];
                      return (
                        <div
                          key={factor.key}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div>
                            <p className="text-xs font-semibold">{factor.label}</p>
                            <p className={`text-[11px] ${subtleText}`}>{factor.scaleHint}</p>
                          </div>
                          <div className="inline-flex items-center gap-1 shrink-0">
                            {[0, 1, 2, 3].map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setScores((prev) => ({ ...prev, [factor.key]: n }))}
                                className={`w-8 h-8 rounded-md font-mono text-xs font-bold transition-colors cursor-pointer ${
                                  val === n
                                    ? n >= 3
                                      ? 'bg-rose-600 text-white'
                                      : n === 2
                                        ? 'bg-[#0054A6] text-white'
                                        : 'bg-[#00A651] text-white'
                                    : isDark
                                      ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                                      : 'bg-white border border-[#CBDCEB] text-slate-700 hover:border-[#0054A6]'
                                }`}
                              >
                                {n}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Analisis Kerentanan &amp; Dampak terhadap Rumah Sakit *
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={vulnerabilityDetail}
                    onChange={(e) => setVulnerabilityDetail(e.target.value)}
                    placeholder="Contoh: Dampak terhadap layanan ICU/OK, pasokan logistik, serta evakuasi pasien non-ambulan..."
                    className={`w-full p-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Rencana Mitigasi &amp; Peningkatan Kesiapsiagaan
                  </label>
                  <textarea
                    rows={2}
                    value={mitigationPlan}
                    onChange={(e) => setMitigationPlan(e.target.value)}
                    placeholder="Contoh: Penguatan SOP HICS, cadangan utilitas 72 jam, serta penjadwalan simulasi bencana berkala..."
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
                    {submitting ? 'Menyimpan...' : 'Simpan Analisis HVA'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* DETAIL HVA MODAL */}
        {inspectRecord && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label={`Detail HVA ${inspectRecord.code}`}
          >
            <div className={`rounded-2xl border w-full max-w-2xl shadow-2xl my-auto overflow-hidden ${cardSurface}`}>
              <div
                className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
                  isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'
                }`}
              >
                <div>
                  <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                    {inspectRecord.code} · Bencana {resolveHvaScope(inspectRecord)} ·{' '}
                    {resolveHvaHazardGroup(inspectRecord)}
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
                    <p className={subtleText}>Area Terdampak</p>
                    <p className="font-semibold mt-0.5">{inspectRecord.location}</p>
                  </div>
                  <div>
                    <p className={subtleText}>Relative Risk</p>
                    <p className="font-mono font-bold text-[#0054A6] dark:text-sky-300 mt-0.5 tabular-nums">
                      {inspectRecord.numericValue ?? '-'}% ({inspectRecord.riskLevel || 'Sedang'})
                    </p>
                  </div>
                  <div>
                    <p className={subtleText}>Tanggal Kajian</p>
                    <p className="font-mono font-semibold mt-0.5">{formatDateId(inspectRecord.date)}</p>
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
                      Analisis Kerentanan &amp; Dampak
                    </p>
                    <p className="mt-0.5 leading-relaxed">{inspectRecord.rcaSummary}</p>
                  </div>
                )}

                {inspectRecord.checklist && inspectRecord.checklist.length > 0 && (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-[#DCE7F3] dark:border-slate-800 rounded-xl overflow-hidden">
                    {inspectRecord.checklist.map((item, idx) => (
                      <div key={item.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                        <span className="font-medium">
                          {idx + 1}. {item.label}
                        </span>
                        <span className="font-mono font-bold text-[#0054A6] dark:text-sky-300 tabular-nums">
                          Skor {item.note || '-'} / 3
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {inspectRecord.notes && (
                  <div>
                    <p className={`text-[11px] font-semibold ${subtleText}`}>Mitigasi &amp; Pengendalian</p>
                    <p className="mt-1 leading-relaxed">{inspectRecord.notes}</p>
                  </div>
                )}

                {canVerify && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                    <input
                      type="text"
                      value={verifyNote}
                      onChange={(e) => setVerifyNote(e.target.value)}
                      placeholder="Catatan verifikasi QR / Unit Head HSE..."
                      className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenPrintReport(buildSingleHvaReport(inspectRecord, user.name))
                        }
                        className="min-h-[36px] px-3.5 rounded-lg border border-[#0054A6]/30 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        <span>Export Lembar HVA</span>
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
                          <span>Verifikasi HVA</span>
                        </button>
                      </div>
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
