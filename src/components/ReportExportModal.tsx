import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, FileDown, FileSpreadsheet, FileText, Loader2, PenTool, X } from 'lucide-react';
import type {
  PrintableReportData,
  ReportSignatory,
  ReportTemplateStyle,
} from '../utils/exportHelpers';
import { DigitalSignatureModal, SignatureImageOrText } from './DigitalSignaturePad';
import {
  enqueueExport,
  formatSignatureDateTime,
  requestExportSignatureStep,
  type ExportSignature,
} from '../utils/exportSignature';
import { OFFICIAL_MAYAPADA_LOGO_URL } from './MayapadaLogo';
import { buildMcfaFormSections } from '../utils/mcfaBeritaAcaraForm';
import { buildWorkPermitFormMarkup } from '../utils/workPermitFormExport';
import {
  buildEmergencyCallLiftMarkup,
  buildPascaBencanaFormMarkup,
} from '../utils/pascaBencanaFormExport';
import { buildTanggaDaruratMarkup } from '../utils/exportHelpers';
import { getPascaBencanaFormDef } from '../data/pascaBencanaForms';
import { buildPcraFrm021FormMarkup } from '../utils/pcraFrm021Export';
import {
  DISASTER_DRILL_CONCLUSION_AREAS,
  DISASTER_DRILL_EVALUATION_AREAS,
  DISASTER_DRILL_REPORT_FORM_CODE,
} from '../utils/disasterDrillReportForm';
import { MKKG_DOCUMENTS } from '../data/mkkgAuditDocuments';
import {
  buildHydrantHasilUji,
  buildHydrantParagrafPembuka,
  buildHydrantRekomendasiLainnya,
  buildHydrantRekomendasiTindakLanjut,
  buildHydrantTekananPompa,
  formatTanggalPanjangId,
} from '../utils/hydrantBeritaAcaraForm';

interface ReportExportModalProps {
  report: PrintableReportData | null;
  customLogoUrl?: string | null;
  onClose: () => void;
}

export function ReportExportModal({ report, customLogoUrl, onClose }: ReportExportModalProps) {
  const [templateStyle, setTemplateStyle] = useState<ReportTemplateStyle>('lengkap');
  const [editableTitle, setEditableTitle] = useState('');
  const [resolvedLogoUrl, setResolvedLogoUrl] = useState<string>(
    customLogoUrl || OFFICIAL_MAYAPADA_LOGO_URL
  );
  const [exportingFormat, setExportingFormat] = useState<'pdf' | 'word' | 'excel' | null>(null);
  const [exporterSignature, setExporterSignature] = useState<ExportSignature | null>(null);
  /** Penandatangan terpilih saat ekspor (null = bawaan dokumen). */
  const [chosenSignatories, setChosenSignatories] = useState<ReportSignatory[] | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [sigOverrides, setSigOverrides] = useState<Record<number, string>>({});
  const [activeSignIdx, setActiveSignIdx] = useState<number | null>(null);
  const [reportAssets, setReportAssets] = useState<{
    signatories: ReportSignatory[];
    noteTitle: string;
    noteBody: string;
  } | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const tableWrapRef = useRef<HTMLDivElement | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const expectedWrapEchoRef = useRef<number | null>(null);
  const expectedStripEchoRef = useRef<number | null>(null);
  const [tableScrollWidth, setTableScrollWidth] = useState(0);
  const [tableClientWidth, setTableClientWidth] = useState(0);
  const [tableScrollLeft, setTableScrollLeft] = useState(0);
  const canScrollX = tableScrollWidth > tableClientWidth + 1;
  const maxScrollLeft = Math.max(0, tableScrollWidth - tableClientWidth);

  // Ukur lebar tabel pratinjau agar kontrol geser horizontal tampil
  // hanya bila tabel benar-benar lebih lebar dari layar.
  useEffect(() => {
    if (!report) return;
    const measure = () => {
      const wrap = tableWrapRef.current;
      if (!wrap) return;
      setTableScrollWidth(wrap.scrollWidth);
      setTableClientWidth(wrap.clientWidth);
      setTableScrollLeft(wrap.scrollLeft);
    };
    const raf = window.requestAnimationFrame(measure);
    const timer = window.setTimeout(measure, 350);
    window.addEventListener('resize', measure);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      window.removeEventListener('resize', measure);
    };
  }, [report, templateStyle]);

  // Sinkronkan bilah geser tempel dengan tabel tanpa saling membatalkan:
  // nilai yang dipasang programatis dicatat sebagai "gema" dan diabaikan
  // saat event gulirnya kembali, sehingga animasi geser halus dari tombol
  // tidak terputus di tengah jalan.
  const syncTableScroll = (from: 'wrap' | 'strip') => {
    const wrap = tableWrapRef.current;
    const strip = stripRef.current;
    if (!wrap || !strip) return;
    if (from === 'wrap') {
      if (expectedWrapEchoRef.current !== null && Math.abs(wrap.scrollLeft - expectedWrapEchoRef.current) <= 1) {
        expectedWrapEchoRef.current = null;
        return;
      }
      expectedStripEchoRef.current = wrap.scrollLeft;
      strip.scrollLeft = wrap.scrollLeft;
      setTableScrollLeft(wrap.scrollLeft);
    } else {
      if (expectedStripEchoRef.current !== null && Math.abs(strip.scrollLeft - expectedStripEchoRef.current) <= 1) {
        expectedStripEchoRef.current = null;
        return;
      }
      expectedWrapEchoRef.current = strip.scrollLeft;
      wrap.scrollLeft = strip.scrollLeft;
      setTableScrollLeft(strip.scrollLeft);
    }
  };

  const scrollTableBy = (dir: 1 | -1) => {
    const wrap = tableWrapRef.current;
    if (!wrap) return;
    wrap.scrollBy({
      left: dir * Math.max(240, wrap.clientWidth * 0.6),
      behavior: 'smooth',
    });
  };

  useEffect(() => {
    if (report) {
      setEditableTitle(report.title);
      setTemplateStyle('lengkap');
      setExportError(null);
      setSigOverrides({});
      setActiveSignIdx(null);
      setExporterSignature(null);
      setChosenSignatories(null);
    }
  }, [report]);

  useEffect(() => {
    let active = true;
    const src = customLogoUrl || OFFICIAL_MAYAPADA_LOGO_URL;
    import('../utils/exportHelpers')
      .then(async (m) => {
        if (!active) return;
        setReportAssets({
          signatories: m.DEFAULT_REPORT_SIGNATORIES,
          noteTitle: m.REPORT_VERIFICATION_NOTE_TITLE,
          noteBody: m.REPORT_VERIFICATION_NOTE_BODY,
        });
        const pngDataUrl = await m.resolvePngLogoDataUrl(src);
        if (active) setResolvedLogoUrl(pngDataUrl);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [customLogoUrl]);

  if (!report) return null;

  const visibleRows = templateStyle === 'ringkas' ? report.rows.slice(0, 10) : report.rows;

  const baseSignatories = report.hideSignatories
    ? []
    : report.signatories && report.signatories.length > 0
      ? report.signatories
      : reportAssets?.signatories ?? [];

  const signatories = (chosenSignatories ?? baseSignatories).map((sig, idx) => ({
    ...sig,
    signatureDataUrl: sigOverrides[idx] ?? sig.signatureDataUrl,
  }));

  const finalReport: PrintableReportData = {
    ...report,
    title: editableTitle.trim() || report.title,
    rows: visibleRows,
    signatories,
    exporterSignature,
  };

  /**
   * Langkah tanda tangan pengekspor sebelum unduh. Mengembalikan laporan
   * final bertanda tangan, atau null bila ekspor dibatalkan.
   */
  const runSignatureStep = async (
    formatLabel: string,
    format: 'xlsx' | 'pdf' | 'docx'
  ): Promise<PrintableReportData | null> => {
    const step = await requestExportSignatureStep({
      title: finalReport.title,
      formatLabel,
      signatorySlots: signatories.map((sig) => ({
        roleLabel: sig.heading,
        defaultName: sig.name,
        defaultTitle: sig.role,
      })),
    });
    if (step.cancelled) return null;
    const appliedSignatories: ReportSignatory[] =
      step.signatories && step.signatories.length > 0
        ? signatories.map((sig, idx) => ({
            ...sig,
            name: step.signatories?.[idx]?.name ?? sig.name,
            role: step.signatories?.[idx]?.title ?? sig.role,
          }))
        : signatories;
    const signedReport: PrintableReportData = {
      ...finalReport,
      signatories: appliedSignatories,
      exporterSignature: step.exporterSignature,
    };
    setChosenSignatories(appliedSignatories);
    setExporterSignature(step.exporterSignature);
    if (step.recipient && step.exporterSignature) {
      enqueueExport({
        title: signedReport.title,
        formatLabel,
        exportedAt: new Date().toISOString(),
        exporter: step.exporterSignature,
        recipientId: step.recipient.id,
        recipientName: step.recipient.name,
        recipientTitle: step.recipient.title,
        recipientEmail: step.recipient.email,
        payload: { kind: 'printable', report: signedReport, format },
      });
    }
    return signedReport;
  };

  const handleDownloadExcel = async () => {
    setExportingFormat('excel');
    setExportError(null);
    try {
      const signedReport = await runSignatureStep('Excel', 'xlsx');
      if (!signedReport) return;
      const { downloadExcelReport } = await import('../utils/exportHelpers');
      await downloadExcelReport(signedReport, {
        customTitle: finalReport.title,
        customLogoUrl: resolvedLogoUrl,
        templateStyle,
        totalRowCount: report.rows.length,
      });
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Gagal membuat file Excel (.xlsx).'
      );
    } finally {
      setExportingFormat(null);
    }
  };

  const handleDownloadWord = async () => {
    setExportingFormat('word');
    setExportError(null);
    try {
      const signedReport = await runSignatureStep('Word', 'docx');
      if (!signedReport) return;
      const { downloadWordReport } = await import('../utils/exportHelpers');
      await downloadWordReport(signedReport, resolvedLogoUrl, signedReport.title, {
        templateStyle,
        totalRowCount: report.rows.length,
      });
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Gagal membuat file Word (.docx).'
      );
    } finally {
      setExportingFormat(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (!sheetRef.current) return;
    setExportingFormat('pdf');
    setExportError(null);
    try {
      const signedReport = await runSignatureStep('PDF', 'pdf');
      if (!signedReport) return;
      // Beri kesempatan pratinjau menggambar blok tanda tangan pengekspor
      await new Promise<void>((resolve) =>
        window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()))
      );
      const { downloadPdfFromPreviewElement } = await import('../utils/exportHelpers');
      const pascaDef = finalReport.pascaBencanaForm
        ? getPascaBencanaFormDef(finalReport.pascaBencanaForm.kind)
        : null;
      // Ceklis Emergency Call Lift dan Formulir Pemantauan Tangga
      // Darurat unggahan pengguna: A4 potret.
      const formPageOptions = pascaDef
        ? { orientation: pascaDef.orientation, format: pascaDef.pageFormat }
        : finalReport.pcraFrm021Form
          ? { orientation: 'portrait' as const, format: 'letter' as const }
          : finalReport.emergencyCallLift || finalReport.tanggaDarurat
          ? { orientation: 'portrait' as const, format: 'a4' as const }
          : undefined;
      await downloadPdfFromPreviewElement(
        sheetRef.current,
        finalReport.filenameBase,
        finalReport.headers.length,
        formPageOptions
      );
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Gagal membuat file PDF. Coba ulangi beberapa saat lagi.'
      );
    } finally {
      setExportingFormat(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs overflow-y-auto p-3 sm:p-6 flex justify-center items-start"
      role="dialog"
      aria-modal="true"
      aria-label="Pratinjau & Export Laporan Resmi HSE"
    >
      <div className="w-full min-w-0 max-w-6xl bg-white dark:bg-[#111C2E] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl print-only-sheet">
        {/* Preview Toolbar (hidden when printing) */}
        <div className="no-print px-5 py-4 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 space-y-3 rounded-t-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-display font-bold text-sm text-slate-900 dark:text-white">
                Pratinjau &amp; Export Laporan Resmi
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Hasil unduhan PDF, Word (.docx), dan Excel (.xlsx) mengikuti tampilan pratinjau dokumen di bawah secara utuh.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={exportingFormat !== null}
                onClick={handleDownloadExcel}
                className="min-h-[38px] px-3.5 rounded-lg border border-[#00A651]/35 bg-[#00A651]/10 hover:bg-[#00A651]/20 disabled:opacity-60 text-[#007A3D] dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {exportingFormat === 'excel' ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#00A651]" />
                ) : (
                  <FileSpreadsheet className="w-4 h-4 text-[#00A651] dark:text-emerald-400" />
                )}
                <span>{exportingFormat === 'excel' ? 'Menyiapkan Excel...' : 'Excel (.XLSX)'}</span>
              </button>
              <button
                type="button"
                disabled={exportingFormat !== null}
                onClick={handleDownloadWord}
                className="min-h-[38px] px-3.5 rounded-lg border border-[#0054A6]/35 bg-[#0054A6]/10 hover:bg-[#0054A6]/20 disabled:opacity-60 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {exportingFormat === 'word' ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#0054A6]" />
                ) : (
                  <FileText className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
                )}
                <span>{exportingFormat === 'word' ? 'Menyiapkan Word...' : 'Word (.DOCX)'}</span>
              </button>
              <button
                type="button"
                disabled={exportingFormat !== null}
                onClick={handleDownloadPdf}
                className="min-h-[38px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {exportingFormat === 'pdf' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileDown className="w-4 h-4" />
                )}
                <span>{exportingFormat === 'pdf' ? 'Menyiapkan PDF...' : 'Simpan PDF'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup pratinjau laporan"
                className="p-2 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {exportError && (
            <div className="rounded-lg px-3.5 py-2 bg-[#EFF6FC] dark:bg-sky-950/50 border border-[#B8D4EE] dark:border-sky-800 text-xs font-medium text-[#003B73] dark:text-sky-200">
              {exportError}
            </div>
          )}

          {/* Template Controls & Editable Report Title */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-slate-200/80 dark:border-slate-800">
            <div className="md:col-span-7">
              <label htmlFor="preview-report-title" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Judul Laporan Resmi
              </label>
              <input
                id="preview-report-title"
                type="text"
                value={editableTitle}
                onChange={(e) => setEditableTitle(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
              />
            </div>
            <div className="md:col-span-5">
              <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Template Dokumen</p>
              <div className={`grid ${report.hidePengesahan ? 'grid-cols-2' : 'grid-cols-3'} gap-1 p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800`}>
                {(
                  [
                    { id: 'lengkap', label: 'Lengkap' },
                    { id: 'ringkas', label: 'Ringkas' },
                    // Laporan tanpa Pengesahan (mis. Ronde Fasilitas)
                    // tidak menawarkan template Verifikasi.
                    ...(report.hidePengesahan
                      ? []
                      : [{ id: 'lampiran', label: 'Verifikasi' } as const]),
                  ] as const
                ).map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setTemplateStyle(tpl.id)}
                    className={`h-8 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      templateStyle === tpl.id
                        ? 'bg-white dark:bg-[#0054A6] text-[#0054A6] dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Printable Official Document Sheet (always crisp white paper surface — captured identically for PDF/Word/Excel) */}
        <div className="bg-slate-100/70 dark:bg-slate-950/70 p-3 sm:p-6 print:p-0 print:bg-white rounded-b-2xl min-w-0">
          <div
            ref={sheetRef}
            className="bg-white text-slate-900 rounded-xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-3 min-w-0 print:border-0 print:shadow-none print:rounded-none print:p-0"
          >
            {finalReport.pcraFrm021Form ? (
              <PcraFrm021FormSheet report={finalReport} logoUrl={resolvedLogoUrl} />
            ) : finalReport.pascaBencanaForm ? (
              <PascaBencanaFormSheet report={finalReport} logoUrl={resolvedLogoUrl} />
            ) : finalReport.emergencyCallLift ? (
              <EmergencyCallLiftFormSheet report={finalReport} logoUrl={resolvedLogoUrl} />
            ) : finalReport.tanggaDarurat ? (
              <TanggaDaruratFormSheet report={finalReport} logoUrl={resolvedLogoUrl} />
            ) : finalReport.workPermitForm ? (
              <WorkPermitFormSheet report={finalReport} logoUrl={resolvedLogoUrl} />
            ) : finalReport.disasterDrillReport ? (
              <DisasterDrillReportSheet report={finalReport} logoUrl={resolvedLogoUrl} />
            ) : finalReport.mcfaBeritaAcara ? (
              <McfaBeritaAcaraSheet
                report={finalReport}
                logoUrl={resolvedLogoUrl}
                signatories={signatories}
                onSign={(idx) => setActiveSignIdx(idx)}
              />
            ) : finalReport.mkkgAudit ? (
              <MkkgAuditSheet
                report={finalReport}
                logoUrl={resolvedLogoUrl}
                signatories={signatories}
                onSign={(idx) => setActiveSignIdx(idx)}
              />
            ) : finalReport.hydrantBeritaAcara ? (
              <HydrantBeritaAcaraSheet
                report={finalReport}
                logoUrl={resolvedLogoUrl}
                signatories={signatories}
                onSign={(idx) => setActiveSignIdx(idx)}
              />
            ) : (
            <>
            {/* Official Mayapada Hospital Letterhead (compact & always horizontal) */}
            <div data-pdf-block="letterhead" className="pb-2 border-b-2 border-[#0054A6]">
              <div className="flex flex-row items-center gap-3">
                <img
                  src={resolvedLogoUrl}
                  alt="Logo Resmi Mayapada Hospital Kuningan (MHKN)"
                  referrerPolicy="no-referrer"
                  className="h-8 sm:h-9 w-auto max-w-[140px] object-contain shrink-0"
                />
                <div className="border-l border-slate-200 pl-3 min-w-0">
                  <p className="font-display font-bold text-xs tracking-wide text-[#0054A6] uppercase leading-tight">
                    Mayapada Hospital Kuningan (MHKN)
                  </p>
                  <p className="text-[11px] text-slate-600 leading-snug">
                    Unit Health Safety Environment (HSE)
                  </p>
                  <p className="text-[10px] text-slate-500 leading-snug">
                    Jl. H.R. Rasuna Said Kav. C-17, Karet Kuningan, Jakarta Selatan
                  </p>
                </div>
              </div>
              <div className="h-[3px] w-20 bg-[#00A651] mt-1.5 rounded-full" />
            </div>

            <div data-pdf-block="title" className="space-y-0.5">
              <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 leading-snug">
                {finalReport.title}
              </h2>
              {finalReport.metaLines && finalReport.metaLines.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-[11px] font-medium text-slate-700">
                  {finalReport.metaLines.map((line) => (
                    <span key={line}>{line}</span>
                  ))}
                </div>
              )}
            </div>

            {/* Data Table — Spacious horizontal slide/scroll for multi-column reports */}
            {finalReport.headers.length >= 6 && (
              <div className="no-print flex items-center justify-between gap-2 text-[11px] text-slate-500">
                <span>Total {finalReport.headers.length} kolom</span>
                <span>← Geser tabel ke samping untuk melihat seluruh kolom →</span>
              </div>
            )}
            <div
              ref={tableWrapRef}
              onScroll={() => syncTableScroll('wrap')}
              tabIndex={0}
              role="region"
              aria-label="Tabel laporan pratinjau, dapat digeser ke samping untuk melihat seluruh kolom"
              className="overflow-x-auto pb-2 preview-horizontal-scroll max-w-full rounded-sm focus:outline-none focus:ring-2 focus:ring-[#0054A6]/40"
            >
              <table
                className={`w-full text-left border-collapse border border-slate-400 ${
                  finalReport.headers.length >= 11
                    ? 'min-w-[1380px] print:min-w-0 text-[10.5px]'
                    : finalReport.headers.length >= 9
                      ? 'min-w-[1160px] print:min-w-0 text-[10.5px]'
                      : finalReport.headers.length >= 6
                        ? 'min-w-[920px] print:min-w-0 text-[11px]'
                        : 'text-[11px]'
                }`}
              >
                <thead>
                  <tr className="bg-[#EEF5FC]">
                    {finalReport.headers.map((h) => (
                      <th
                        key={h}
                        className="py-1.5 px-2 font-semibold text-[#003B73] border border-slate-400 border-b-2 border-b-[#0054A6] whitespace-nowrap"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((row, idx) => (
                    <tr key={idx}>
                      {row.map((cell, cIdx) => {
                        const isCompactDate = /^\d{2,4}[-/]\d{2}[-/]\d{2}$/.test(cell.trim());
                        return (
                          <td
                            key={cIdx}
                            className={`py-1.5 px-2 align-top text-slate-800 whitespace-pre-line border border-slate-300 leading-snug ${
                              cIdx === 0 ? 'font-mono font-medium whitespace-nowrap' : ''
                            } ${isCompactDate ? 'font-mono whitespace-nowrap tabular-nums' : ''}`}
                          >
                            {cell}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              {templateStyle === 'ringkas' && report.rows.length > 10 && (
                <p data-pdf-block="ringkas-note" className="text-[10px] text-slate-500 mt-1.5 italic">
                  Menampilkan 10 baris teratas dari {report.rows.length} total data (pilih template Lengkap untuk seluruh baris).
                </p>
              )}
            </div>

            {templateStyle === 'lampiran' && !report.hidePengesahan && (
              <div
                data-pdf-block="verification"
                className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-[11px] text-slate-700 space-y-1"
              >
                <p className="font-semibold text-[#0054A6]">{reportAssets?.noteTitle ?? ''}</p>
                <p>{reportAssets?.noteBody ?? ''}</p>
              </div>
            )}

            {/* Signature Approval Block */}
            <div
              data-pdf-block="signatories"
              className={`pt-5 grid gap-4 sm:gap-6 text-[11px] text-center ${
                signatories.length === 2
                  ? 'grid-cols-2 max-w-xl mx-auto'
                  : signatories.length >= 4
                    ? 'grid-cols-2 sm:grid-cols-4'
                    : 'grid-cols-2 sm:grid-cols-3'
              }`}
            >
              {signatories.map((sig, idx) => (
                <div key={`${sig.heading}-${sig.name}-${idx}`} className="min-w-0">
                  <p className="text-slate-600 min-h-[2.2em]">{sig.heading}</p>
                  <div className="min-h-[54px] flex flex-col items-center justify-center gap-1 py-1">
                    {sig.signatureDataUrl && (
                      <SignatureImageOrText
                        value={sig.signatureDataUrl}
                        alt={`Tanda tangan ${sig.name}`}
                        className="max-h-12 w-auto max-w-full sm:max-w-[140px] object-contain mx-auto"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveSignIdx(idx)}
                      className="no-print px-2 py-0.5 rounded border border-[#0054A6]/30 bg-[#0054A6]/10 hover:bg-[#0054A6]/20 text-[#0054A6] text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <PenTool className="w-2.5 h-2.5" />
                      <span>{sig.signatureDataUrl ? 'Ubah TTD' : 'Tanda Tangani'}</span>
                    </button>
                  </div>
                  <p className="font-semibold text-slate-900 border-t border-slate-300 pt-1">{sig.name}</p>
                  <p className="text-slate-500 text-[10px]">{sig.role}</p>
                </div>
              ))}
            </div>

            {exporterSignature && (
              <div data-pdf-block="exporter-signature" className="pt-5 text-[11px]">
                <p className="font-semibold text-[#0054A6]">Tanda Tangan Export</p>
                <p className="text-slate-600 mt-2">Di-export dan ditandatangani oleh:</p>
                <div className="min-h-[54px] flex items-center py-1">
                  {exporterSignature.signatureDataUrl && (
                    <SignatureImageOrText
                      value={exporterSignature.signatureDataUrl}
                      alt={`Tanda tangan ${exporterSignature.name}`}
                      className="max-h-12 w-auto max-w-[180px] object-contain"
                    />
                  )}
                </div>
                <p className="font-semibold text-slate-900 border-t border-slate-300 pt-1 inline-block pr-10">
                  {exporterSignature.name}
                </p>
                <p className="text-slate-500 text-[10px]">
                  Ditandatangani: {formatSignatureDateTime(exporterSignature.signedAt)} WIB
                </p>
              </div>
            )}
            </>
            )}
            {(finalReport.documentationPhotos ?? []).filter((ph) => ph.dataUrl).length > 0 && (
              <div data-pdf-page-break="dokumentasi" className="pt-6">
                <p className="text-center font-display font-bold text-sm text-slate-900">DOKUMENTASI</p>
                <p className="text-center text-[11px] text-slate-500 mt-1">
                  Foto dokumentasi pengisian checklist — {finalReport.title}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                  {(finalReport.documentationPhotos ?? [])
                    .filter((ph) => ph.dataUrl)
                    .map((ph, idx) => (
                      <figure key={ph.id || idx} className="border border-slate-200 rounded-lg overflow-hidden">
                        <img
                          src={ph.dataUrl}
                          alt={`Foto dokumentasi ${idx + 1}`}
                          className="w-full h-56 object-cover"
                        />
                        <figcaption className="px-2 py-1.5 text-[11px] text-slate-600">
                          {idx + 1}. {ph.caption || ph.fileName || 'Foto dokumentasi'}
                        </figcaption>
                      </figure>
                    ))}
                </div>
              </div>
            )}
          </div>

          {/* Kontrol geser horizontal: selalu terlihat saat tabel lebih lebar
              dari layar. Berada di luar lembar dokumen (sheetRef) sehingga
              tidak ikut tertangkap ke hasil unduhan PDF. */}
          {canScrollX && (
            <div className="no-print sticky bottom-3 z-20 mt-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 shadow-lg px-3 py-2 backdrop-blur-sm">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollTableBy(-1)}
                  disabled={tableScrollLeft <= 1}
                  aria-label="Geser tabel ke kiri"
                  className="min-h-[38px] px-2.5 rounded-lg border border-[#0054A6]/35 bg-[#0054A6]/10 hover:bg-[#0054A6]/20 disabled:opacity-40 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span className="hidden sm:inline">Kiri</span>
                </button>
                <div
                  ref={stripRef}
                  onScroll={() => syncTableScroll('strip')}
                  aria-hidden="true"
                  className="preview-top-scrollbar flex-1 min-w-0 overflow-x-scroll"
                >
                  <div style={{ width: tableScrollWidth, height: 1 }} />
                </div>
                <button
                  type="button"
                  onClick={() => scrollTableBy(1)}
                  disabled={tableScrollLeft >= maxScrollLeft - 1}
                  aria-label="Geser tabel ke kanan"
                  className="min-h-[38px] px-2.5 rounded-lg border border-[#0054A6]/35 bg-[#0054A6]/10 hover:bg-[#0054A6]/20 disabled:opacity-40 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <span className="hidden sm:inline">Kanan</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Tabel lebih lebar dari layar — geser bilah di atas atau tekan tombol Kiri/Kanan untuk melihat kolom terakhir.
              </p>
            </div>
          )}
        </div>
      </div>

      <DigitalSignatureModal
        open={activeSignIdx !== null}
        title={
          activeSignIdx !== null && signatories[activeSignIdx]
            ? `Tanda Tangan Digital — ${signatories[activeSignIdx].heading}`
            : 'Tanda Tangan Digital'
        }
        signerName={activeSignIdx !== null ? signatories[activeSignIdx]?.name : undefined}
        initialValue={activeSignIdx !== null ? signatories[activeSignIdx]?.signatureDataUrl : undefined}
        onClose={() => setActiveSignIdx(null)}
        onSave={(pngDataUrl) => {
          if (activeSignIdx !== null) {
            setSigOverrides((prev) => ({ ...prev, [activeSignIdx]: pngDataUrl }));
          }
        }}
      />
    </div>
  );
}

/**
 * Lembar Berita Acara Kejadian Fire Alarm (MCFA) persis formulir
 * MHKN/K3/033/2025-00: logo Mayapada kecil kiri, judul tengah, logo
 * K3 kanan; empat tabel A–D bergaris hitam; kotak pilihan butir
 * 5/11/14/16; kode formulir kiri bawah; kotak penandatangan dengan
 * Tanggal/Jam. PDF diunduh dari lembar ini.
 */
function McfaBeritaAcaraSheet({
  report,
  logoUrl,
  signatories,
  onSign,
}: {
  report: PrintableReportData;
  logoUrl: string;
  signatories: ReportSignatory[];
  onSign: (idx: number) => void;
}) {
  const d = report.mcfaBeritaAcara;
  if (!d) return null;
  const sections = buildMcfaFormSections(d);
  const cell = 'border border-black px-1 py-0.5 align-middle whitespace-pre-line break-words';
  return (
    <div className="mx-auto w-[86%] max-w-[740px] font-[Arial,Helvetica,sans-serif] text-black text-[11px] leading-snug">
      <div className="flex items-center gap-3">
        <img src={logoUrl} alt="Mayapada Hospital" className="h-6 w-auto max-w-[110px] object-contain shrink-0" />
        <h2 className="flex-1 text-center text-[13px] font-bold leading-tight">
          FORMULIR BERITA ACARA KEJADIAN FIRE ALARM
        </h2>
        <img src="/assets/logo-k3-transparent.png" alt="Logo K3" className="h-8 w-8 object-contain shrink-0" />
      </div>
      {sections.map((sec, secIdx) => (
        <div key={sec.heading} data-pdf-block="mcfa-section">
          {secIdx === 3 && (
            <>
              <p className="mt-1 text-[10px]">MHKN/K3/033/2025-00</p>
              <div className="mt-5 flex items-center justify-between">
                <img src={logoUrl} alt="Mayapada Hospital" className="h-6 w-auto max-w-[110px] object-contain" />
                <img src="/assets/logo-k3-transparent.png" alt="Logo K3" className="h-8 w-8 object-contain" />
              </div>
            </>
          )}
          <p className="mt-3 mb-0.5 font-bold text-[11px]">{sec.heading}</p>
          <table className="w-full table-fixed border-collapse border-[1.5px] border-black">
            <thead>
              <tr>
                <th className={`${cell} w-[4.5%] text-center font-normal`}>No</th>
                <th className={`${cell} w-[37%] text-center font-normal`}>Uraian</th>
                <th className={`${cell} w-[58.5%] text-center font-normal`}>Detail Isian</th>
              </tr>
            </thead>
            <tbody>
              {sec.rows.map((row) => (
                <tr key={row.no}>
                  <td className={`${cell} text-center`}>{row.no}</td>
                  <td className={cell}>{row.label}</td>
                  <td className={`${cell} !p-0`} style={row.minHeightPx ? { height: row.minHeightPx } : undefined}>
                    {row.options ? (
                      <table className="w-full border-collapse">
                        <tbody>
                          {row.options.map((opt) => (
                            <tr key={opt.label}>
                              <td className="border-b border-black px-1 py-[3px] last:border-b-0">
                                {opt.checked ? '☑' : '☐'}{' '}
                                <span className={opt.bold ? 'font-bold' : undefined}>{opt.label}</span>
                                {opt.label === 'Lainnya' ? `: ${opt.otherText ?? ''}` : ''}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <span className="block px-1 py-0.5">
                        {row.valuePrefix ? `${row.valuePrefix} ` : ''}
                        {row.value ?? ''}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      <div data-pdf-block="signatories" className="mt-3 border border-neutral-500">
        <div className="grid grid-cols-3">
          {signatories.map((sig, idx) => (
            <div key={`${sig.heading}-${idx}`} className="px-3 pt-2 pb-1 min-w-0">
              <p>{sig.heading}</p>
              <div className="min-h-[64px] flex flex-col items-start justify-center gap-1 py-1">
                {sig.signatureDataUrl && (
                  <SignatureImageOrText
                    value={sig.signatureDataUrl}
                    alt={`Tanda tangan ${sig.name}`}
                    className="max-h-12 w-auto max-w-[150px] object-contain"
                  />
                )}
                <button
                  type="button"
                  onClick={() => onSign(idx)}
                  className="no-print px-2 py-0.5 rounded border border-[#0054A6]/30 bg-[#0054A6]/10 hover:bg-[#0054A6]/20 text-[#0054A6] text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <PenTool className="w-2.5 h-2.5" />
                  <span>{sig.signatureDataUrl ? 'Ubah TTD' : 'Tanda Tangani'}</span>
                </button>
              </div>
              <p>{sig.name}</p>
              <p>{sig.role}</p>
            </div>
          ))}
        </div>
        <div className="px-3 pt-2 pb-4">
          <p>Tanggal&nbsp;&nbsp;&nbsp;:&nbsp;{d.tanggalTandaTangan || ''}</p>
          <p>Jam&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;:&nbsp;{d.jamTandaTangan || ''}</p>
        </div>
      </div>
      <p className="mt-1 text-[10px]">MHKN/K3/033/2025-00</p>
      {report.exporterSignature && (
        <div data-pdf-block="exporter-signature" className="pt-5">
          <p className="font-bold">Tanda Tangan Export</p>
          <p className="mt-2">Di-export dan ditandatangani oleh:</p>
          <div className="min-h-[54px] flex items-center py-1">
            {report.exporterSignature.signatureDataUrl && (
              <SignatureImageOrText
                value={report.exporterSignature.signatureDataUrl}
                alt={`Tanda tangan ${report.exporterSignature.name}`}
                className="max-h-12 w-auto max-w-[180px] object-contain"
              />
            )}
          </div>
          <p className="font-bold border-t border-black pt-1 inline-block pr-10">
            {report.exporterSignature.name}
          </p>
          <p className="text-[10px]">
            Ditandatangani: {formatSignatureDateTime(report.exporterSignature.signedAt)} WIB
          </p>
        </div>
      )}
      {report.verifierSignature && (
        <div data-pdf-block="verifier-signature" className="pt-5">
          <p className="font-bold">Tanda Tangan Verifikator</p>
          <p className="mt-2">Diverifikasi dan ditandatangani oleh:</p>
          <div className="min-h-[54px] flex items-center py-1">
            {report.verifierSignature.signatureDataUrl && (
              <SignatureImageOrText
                value={report.verifierSignature.signatureDataUrl}
                alt={`Tanda tangan ${report.verifierSignature.name}`}
                className="max-h-12 w-auto max-w-[180px] object-contain"
              />
            )}
          </div>
          <p className="font-bold border-t border-black pt-1 inline-block pr-10">
            {report.verifierSignature.name}
          </p>
          <p className="text-[10px]">
            Ditandatangani: {formatSignatureDateTime(report.verifierSignature.signedAt)} WIB
          </p>
        </div>
      )}
    </div>
  );
}

/** Pilihan formulir drill dengan tanda ✓ pada pilihan terpilih. */
function drillChoice(value: string, first: string, second: string): string {
  return `${first}${value === first ? ' ✓' : ''} / ${second}${value === second ? ' ✓' : ''}`;
}

/**
 * Lembar Laporan Drill Emergency Bencana persis formulir
 * MHKN/K3/034/2025-00: kop logo Mayapada kiri + logo K3 kanan, judul
 * serif tebal tengah, tabel Informasi Latar Belakang, tabel Evaluasi
 * Simulasi (pita area hijau zaitun, ✓ pada kolom terpilih; kepala
 * tabel di <thead> sehingga berulang di tiap halaman PDF seperti
 * formulir), tabel SIMPULAN DAN PERENCANAAN AKSI, penandatangan
 * Pembuat Laporan/Mengetahui (K3L, Kadept FMS-GA, Hospital Director),
 * kode formulir kiri bawah, lalu tanda tangan pengekspor/verifikator.
 * PDF diunduh dari lembar ini.
 */
function DisasterDrillReportSheet({
  report,
  logoUrl,
}: {
  report: PrintableReportData;
  logoUrl: string;
}) {
  const d = report.disasterDrillReport;
  if (!d) return null;
  const cell = 'border border-black px-1.5 py-1 align-middle whitespace-pre-line break-words';
  const band = 'border border-black bg-[#C3BD96] px-1.5 py-1 font-bold';
  const checkCols = ['Ya, Lengkap', 'Sebagian', 'Tidak', 'N/A'] as const;
  const backgroundRows: { label: string; value: string; minHeightPx?: number }[] = [
    { label: 'Tanggal simulasi', value: d.tanggalSimulasi },
    { label: 'Koordinator simulasi', value: d.koordinatorSimulasi },
    {
      label: 'Tipe dan deskripsi simulasi',
      value: [
        drillChoice(d.tipeSimulasi, 'Aktual', 'Simulasi'),
        ...(d.deskripsiSimulasi ? [d.deskripsiSimulasi] : []),
      ].join('\n'),
    },
    { label: '', value: 'Melibatkan.....' },
    {
      label: '',
      value: `Melibatkan komunitas secara luas : ${drillChoice(d.melibatkanKomunitas, 'Ya', 'Tidak')}`,
    },
    {
      label: '',
      value: `Melibatkan pimpinan-pimpinan tertinggi : ${drillChoice(d.melibatkanPimpinan, 'Ya', 'Tidak')}`,
    },
    { label: 'Lokasi', value: d.lokasi },
    { label: 'Unit kerja yang terlibat', value: d.unitKerjaTerlibat },
    {
      label: 'Estimasi waktu mulai simulasi',
      value: `${d.estimasiMulai ? `Estimasi: ${d.estimasiMulai} — ` : ''}Simulasi dimulai pukul : ${d.pukulMulai}`,
    },
    {
      label: 'Estimasi waktu selesai simulasi',
      value: `${d.estimasiSelesai ? `Estimasi: ${d.estimasiSelesai} — ` : ''}Simulasi selesai pukul : ${d.pukulSelesai}`,
    },
    { label: 'Tujuan umum simulasi', value: d.tujuanUmum, minHeightPx: 34 },
    { label: 'Nama petugas pencatat', value: d.namaPetugasPencatat },
    { label: 'Catatan-catatan penting', value: d.catatanPenting, minHeightPx: 34 },
  ];
  const formSignatories = [
    { name: d.namaK3l ?? '', role: 'K3L' },
    { name: d.namaKadeptFmsga ?? '', role: 'Kadept FMS-GA' },
    { name: d.namaHospitalDirector ?? '', role: 'Hospital Director' },
  ];
  return (
    <div className="mx-auto w-full max-w-[860px] font-[Arial,Helvetica,sans-serif] text-black text-[12px] leading-snug">
      <div data-pdf-block="drill-letterhead">
        <div className="flex items-start justify-between gap-3">
          <img src={logoUrl} alt="Mayapada Hospital" className="h-9 w-auto max-w-[170px] object-contain shrink-0" />
          <img src="/assets/logo-k3-transparent.png" alt="Logo K3" className="h-11 w-11 object-contain shrink-0" />
        </div>
        <h2 className="mt-1 text-center font-[Georgia,'Times_New_Roman',serif] text-[21px] font-bold leading-tight">
          Laporan Drill Emergency Bencana
        </h2>
      </div>

      <div data-pdf-block="drill-background">
        <table className="mt-2 w-full table-fixed border-collapse border-[1.5px] border-black">
          <thead>
            <tr>
              <th colSpan={2} className={`${cell} text-center font-normal`}>
                Informasi Latar Belakang
              </th>
            </tr>
          </thead>
          <tbody>
            {backgroundRows.map((row, idx) => (
              <tr key={idx}>
                <td className={`${cell} w-[39.7%]`}>{row.label}</td>
                <td
                  className={`${cell} w-[60.3%]`}
                  style={row.minHeightPx ? { height: row.minHeightPx } : undefined}
                >
                  {row.value}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div data-pdf-block="drill-evaluation">
        <table className="mt-5 w-full table-fixed border-collapse border-[1.5px] border-black">
          <thead>
            <tr>
              <th colSpan={6} className={`${cell} text-center font-bold`}>
                Evaluasi Simulasi
              </th>
            </tr>
            <tr>
              <th className={`${cell} w-[39.7%] text-left font-bold`}>Area Inti</th>
              <th className={`${cell} w-[11.6%] text-left font-bold`}>Ya, Lengkap</th>
              <th className={`${cell} w-[10.7%] text-left font-bold`}>Sebagian</th>
              <th className={`${cell} w-[6.6%] text-left font-bold`}>Tidak</th>
              <th className={`${cell} w-[6.8%] text-left font-bold`}>N/A</th>
              <th className={`${cell} w-[24.6%] text-left font-bold`}>Keterangan</th>
            </tr>
          </thead>
          <tbody>
            {DISASTER_DRILL_EVALUATION_AREAS.map((area) => (
              <Fragment key={area.id}>
                <tr>
                  <td colSpan={6} className={band}>
                    {area.label}
                  </td>
                </tr>
                {area.items.map((item) => {
                  const entry = d.evaluasi[item.id];
                  return (
                    <tr key={item.id}>
                      <td className={cell}>{item.label}</td>
                      {checkCols.map((col) => (
                        <td key={col} className={`${cell} text-center text-[14px] font-bold`}>
                          {entry?.value === col ? '✓' : ''}
                        </td>
                      ))}
                      <td className={cell}>{entry?.keterangan ?? ''}</td>
                    </tr>
                  );
                })}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      <div data-pdf-block="drill-conclusion">
        <table className="mt-5 w-full table-fixed border-collapse border-[1.5px] border-black">
          <thead>
            <tr>
              <th colSpan={5} className={`${cell} text-center font-bold`}>
                SIMPULAN DAN PERENCANAAN AKSI
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={5} className={cell} style={{ height: 76 }}>
                {'Simpulan singkat dari simulasi kedaruratan:'}
                {d.simpulanSingkat ? `\n${d.simpulanSingkat}` : ''}
              </td>
            </tr>
            <tr>
              <td className={`${cell} w-[31%]`}>Isu / Konklusi</td>
              <td className={`${cell} w-[23.5%]`}>Rencana Tindak Lanjut</td>
              <td className={`${cell} w-[14.3%]`}>PIC</td>
              <td className={`${cell} w-[12.8%]`}>Deadline</td>
              <td className={`${cell} w-[18.4%]`}>Keterangan</td>
            </tr>
            {DISASTER_DRILL_CONCLUSION_AREAS.map((area) => {
              const action = d.rencanaAksi[area.id];
              return (
                <Fragment key={area.id}>
                  <tr>
                    <td colSpan={5} className={band}>
                      {area.label}
                    </td>
                  </tr>
                  <tr style={{ height: 24 }}>
                    <td className={cell}>{action?.isu ?? ''}</td>
                    <td className={cell}>{action?.rencana ?? ''}</td>
                    <td className={cell}>{action?.pic ?? ''}</td>
                    <td className={cell}>{action?.deadline ?? ''}</td>
                    <td className={cell}>{action?.keterangan ?? ''}</td>
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <div data-pdf-block="signatories" className="mt-8">
        <div className="grid grid-cols-3">
          <p className="pl-6">Pembuat Laporan</p>
          <p>Mengetahui</p>
          <p />
        </div>
        <div className="mt-16 grid grid-cols-3 gap-10">
          {formSignatories.map((sig) => (
            <div key={sig.role} className="min-w-0 text-center">
              <p className="min-h-[1.2em] whitespace-pre-line break-words">{sig.name}</p>
              <p className="border-t border-black pt-1">{sig.role}</p>
            </div>
          ))}
        </div>
      </div>
      <p className="mt-10 text-[10px]">{DISASTER_DRILL_REPORT_FORM_CODE}</p>

      {report.exporterSignature && (
        <div data-pdf-block="exporter-signature" className="pt-5">
          <p className="font-bold">Tanda Tangan Export</p>
          <p className="mt-2">Di-export dan ditandatangani oleh:</p>
          <div className="min-h-[54px] flex items-center py-1">
            {report.exporterSignature.signatureDataUrl && (
              <SignatureImageOrText
                value={report.exporterSignature.signatureDataUrl}
                alt={`Tanda tangan ${report.exporterSignature.name}`}
                className="max-h-12 w-auto max-w-[180px] object-contain"
              />
            )}
          </div>
          <p className="font-bold border-t border-black pt-1 inline-block pr-10">
            {report.exporterSignature.name}
          </p>
          <p className="text-[10px]">
            Ditandatangani: {formatSignatureDateTime(report.exporterSignature.signedAt)} WIB
          </p>
        </div>
      )}
      {report.verifierSignature && (
        <div data-pdf-block="verifier-signature" className="pt-5">
          <p className="font-bold">Tanda Tangan Verifikator</p>
          <p className="mt-2">Diverifikasi dan ditandatangani oleh:</p>
          <div className="min-h-[54px] flex items-center py-1">
            {report.verifierSignature.signatureDataUrl && (
              <SignatureImageOrText
                value={report.verifierSignature.signatureDataUrl}
                alt={`Tanda tangan ${report.verifierSignature.name}`}
                className="max-h-12 w-auto max-w-[180px] object-contain"
              />
            )}
          </div>
          <p className="font-bold border-t border-black pt-1 inline-block pr-10">
            {report.verifierSignature.name}
          </p>
          <p className="text-[10px]">
            Ditandatangani: {formatSignatureDateTime(report.verifierSignature.signedAt)} WIB
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * Lembar gabungan Audit MKKG dokumen 1–11 mengikuti format dokumen
 * acuan pengguna: tiap dokumen judul + bagian + tabel label:nilai +
 * tabel grid, tanpa blok penandatangan "Jakarta, ... Fire Safety
 * Manager" (dihapus atas permintaan pengguna). PDF diunduh dari
 * lembar ini; tanda tangan digital pengekspor/verifikator sesudahnya.
 */
function MkkgAuditSheet({
  report,
  logoUrl,
  signatories,
  onSign,
}: {
  report: PrintableReportData;
  logoUrl: string;
  signatories: ReportSignatory[];
  onSign: (idx: number) => void;
}) {
  const d = report.mkkgAudit;
  if (!d) return null;
  const cell = 'border border-black px-1.5 py-1 align-top whitespace-pre-line break-words';
  return (
    <div className="mx-auto w-full max-w-[860px] font-[Arial,Helvetica,sans-serif] text-black text-[12px] leading-snug">
      {MKKG_DOCUMENTS.map((doc) => {
        const parts: ReactNode[] = [];
        let fieldRows: ReactNode[] = [];
        const flush = (key: string) => {
          if (fieldRows.length > 0) {
            parts.push(
              <table key={key} className="w-full table-fixed border-collapse border border-black">
                <tbody>{fieldRows}</tbody>
              </table>
            );
            fieldRows = [];
          }
        };
        doc.blocks.forEach((block, bi) => {
          if (block.kind === 'heading') {
            flush(`f-${bi}`);
            parts.push(
              <p key={bi} className="mt-4 mb-0 border border-black border-b-0 bg-[#EAF1F8] px-1.5 py-1 font-bold break-after-avoid">
                {block.text}
              </p>
            );
          } else if (block.kind === 'para') {
            flush(`f-${bi}`);
            parts.push(
              <p key={bi} className="mt-2">
                {block.text}
              </p>
            );
          } else if (block.kind === 'field') {
            fieldRows.push(
              <tr key={block.id}>
                <td className={`${cell} w-[50%] bg-[#F7F9FB] ${block.indent ? 'pl-5' : ''}`}>{block.label}</td>
                <td className={`${cell} w-[3%] bg-[#F7F9FB] text-center`}>:</td>
                <td className={`${cell} w-[47%]`}>{d.values[block.id] || '\u00a0'}</td>
              </tr>
            );
          } else {
            flush(`f-${bi}`);
            const rows = d.grids[block.id] ?? block.defaultRows;
            const headerGrid = ['d4g1', 'd4g2', 'd4g3', 'd5g1', 'd5g2', 'd5g3'].includes(block.id);
            parts.push(
              <table key={block.id} className="mt-0.5 mb-1.5 w-full table-fixed border-collapse border border-black">
                <tbody>
                  {rows.map((row, ri) => (
                    <tr key={ri}>
                      {row.map((c, ci) => (
                        <td
                          key={ci}
                          className={`${cell} ${headerGrid && ri === 0 ? 'bg-[#EAF1F8] text-center font-bold' : ''}`}
                        >
                          {c || '\u00a0'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            );
          }
        });
        flush('f-end');
        return (
          <div key={doc.no} data-pdf-block="mkkg-doc" className="mt-8 first:mt-0">
            <div className="flex items-center gap-3 border-b-[2.5px] border-[#003B73] pb-1.5 mb-2.5">
              <img src={logoUrl} alt="Mayapada Hospital" className="h-7 w-auto max-w-[130px] object-contain shrink-0" />
              <div className="flex-1">
                <h2 className="text-center text-[15px] font-bold leading-tight">{doc.title}</h2>
                <p className="text-center text-[10px] text-neutral-600">
                  Audit Manajemen Keselamatan Kebakaran Gedung (MKKG) — Dokumen {doc.no} dari 11
                </p>
              </div>
              <img src="/assets/logo-k3-transparent.png" alt="Logo K3" className="h-9 w-9 object-contain shrink-0" />
            </div>
            {parts}
            <p className="mt-3.5 border-t border-neutral-400 pt-1 text-[9px] text-neutral-500">
              Audit MKKG — Dokumen {doc.no} dari 11: {doc.title}
            </p>
          </div>
        );
      })}
      {signatories.length > 0 && (
      <div data-pdf-block="signatories" className="mt-6 border border-neutral-500">
        <div className="grid" style={{ gridTemplateColumns: `repeat(${Math.max(1, signatories.length)}, minmax(0, 1fr))` }}>
          {signatories.map((sig, idx) => (
            <div key={`${sig.heading}-${idx}`} className="px-3 pt-2 pb-1 min-w-0">
              <p>{sig.heading}</p>
              <div className="min-h-[64px] flex flex-col items-start justify-center gap-1 py-1">
                {sig.signatureDataUrl && (
                  <SignatureImageOrText
                    value={sig.signatureDataUrl}
                    alt={`Tanda tangan ${sig.name}`}
                    className="max-h-12 w-auto max-w-[150px] object-contain"
                  />
                )}
                <button
                  type="button"
                  onClick={() => onSign(idx)}
                  className="no-print px-2 py-0.5 rounded border border-[#0054A6]/30 bg-[#0054A6]/10 hover:bg-[#0054A6]/20 text-[#0054A6] text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <PenTool className="w-2.5 h-2.5" />
                  <span>{sig.signatureDataUrl ? 'Ubah TTD' : 'Tanda Tangani'}</span>
                </button>
              </div>
              <p>{sig.name}</p>
              <p>{sig.role}</p>
            </div>
          ))}
        </div>
      </div>
      )}
      <p className="mt-10 text-[10px]">{DISASTER_DRILL_REPORT_FORM_CODE}</p>

      {report.exporterSignature && (
        <div data-pdf-block="exporter-signature" className="pt-5">
          <p className="font-bold">Tanda Tangan Export</p>
          <p className="mt-2">Di-export dan ditandatangani oleh:</p>
          <div className="min-h-[54px] flex items-center py-1">
            {report.exporterSignature.signatureDataUrl && (
              <SignatureImageOrText
                value={report.exporterSignature.signatureDataUrl}
                alt={`Tanda tangan ${report.exporterSignature.name}`}
                className="max-h-12 w-auto max-w-[180px] object-contain"
              />
            )}
          </div>
          <p className="font-bold border-t border-black pt-1 inline-block pr-10">
            {report.exporterSignature.name}
          </p>
          <p className="text-[10px]">
            Ditandatangani: {formatSignatureDateTime(report.exporterSignature.signedAt)} WIB
          </p>
        </div>
      )}
      {report.verifierSignature && (
        <div data-pdf-block="verifier-signature" className="pt-5">
          <p className="font-bold">Tanda Tangan Verifikator</p>
          <p className="mt-2">Diverifikasi dan ditandatangani oleh:</p>
          <div className="min-h-[54px] flex items-center py-1">
            {report.verifierSignature.signatureDataUrl && (
              <SignatureImageOrText
                value={report.verifierSignature.signatureDataUrl}
                alt={`Tanda tangan ${report.verifierSignature.name}`}
                className="max-h-12 w-auto max-w-[180px] object-contain"
              />
            )}
          </div>
          <p className="font-bold border-t border-black pt-1 inline-block pr-10">
            {report.verifierSignature.name}
          </p>
          <p className="text-[10px]">
            Ditandatangani: {formatSignatureDateTime(report.verifierSignature.signedAt)} WIB
          </p>
        </div>
      )}
    </div>
  );
}
/**
 * Lembar Berita Acara Uji Fungsi Hydrant Indoor/Gedung persis dokumen
 * acuan: logo Mayapada kecil kiri atas, judul BERITA ACARA tengah,
 * Perihal/Lampiran, narasi hasil uji dan rekomendasi bernomor, blok
 * penandatangan Pembuat Laporan / Pelaksana Kegiatan / Mengetahui,
 * halaman DOKUMENTASI foto dua kolom. PDF diunduh dari lembar ini.
 */
function HydrantBeritaAcaraSheet({
  report,
  logoUrl,
  signatories,
  onSign,
}: {
  report: PrintableReportData;
  logoUrl: string;
  signatories: ReportSignatory[];
  onSign: (idx: number) => void;
}) {
  const d = report.hydrantBeritaAcara;
  if (!d) return null;
  const hasil = buildHydrantHasilUji(d);
  const tekananPompa = buildHydrantTekananPompa(d);
  const tindakLanjut = buildHydrantRekomendasiTindakLanjut(d);
  const rekomendasiLainnya = buildHydrantRekomendasiLainnya(d);
  const foto = (d.dokumentasiFoto ?? []).filter(Boolean);

  const sigBlock = (idx: number, nama: string, jabatan: string) => {
    const sig = signatories[idx];
    return (
      <div className="text-center min-w-0">
        <div className="min-h-[72px] flex flex-col items-center justify-center gap-1 py-1">
          {sig?.signatureDataUrl && (
            <SignatureImageOrText
              value={sig.signatureDataUrl}
              alt={`Tanda tangan ${nama}`}
              className="max-h-12 w-auto max-w-[150px] object-contain"
            />
          )}
          <button
            type="button"
            onClick={() => onSign(idx)}
            className="no-print px-2 py-0.5 rounded border border-[#0054A6]/30 bg-[#0054A6]/10 hover:bg-[#0054A6]/20 text-[#0054A6] text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <PenTool className="w-2.5 h-2.5" />
            <span>{sig?.signatureDataUrl ? 'Ubah TTD' : 'Tanda Tangani'}</span>
          </button>
        </div>
        <p className="font-bold underline">{sig?.name || nama}</p>
        <p>{sig?.role || jabatan}</p>
      </div>
    );
  };

  return (
    <div className="mx-auto w-full max-w-[820px] font-[Arial,Helvetica,sans-serif] text-black text-[13px] leading-relaxed">
      <img src={logoUrl} alt="Mayapada Hospital" className="h-9 w-auto max-w-[150px] object-contain" />
      <h2 className="mt-7 mb-9 text-center text-[15px] font-bold">BERITA ACARA</h2>
      <table className="border-collapse">
        <tbody>
          <tr>
            <td className="w-[92px] align-top">Perihal</td>
            <td>: {d.perihal}</td>
          </tr>
          <tr>
            <td className="align-top">Lampiran</td>
            <td>: {d.lampiran}</td>
          </tr>
        </tbody>
      </table>
      <p className="mt-5 text-justify">{buildHydrantParagrafPembuka(d)}</p>
      <p className="text-justify">
        Berdasarkan hasil uji fungsi <i>hydrant Indoor</i>/Gedung dinyatakan:
      </p>
      <ol className="list-decimal pl-6">
        {hasil.map((line, idx) => (
          <li key={idx} className="text-justify">{line}</li>
        ))}
      </ol>
      <p className="mt-5 text-justify">
        Berdasarkan hasil uji fungsi tersebut, HSE Mayapada Hospital Kuningan
        merekomendasikan:
      </p>
      <ol className="list-decimal pl-6">
        <li className="text-justify">
          {d.rekomendasiStandar}
          {tekananPompa.map((row) => (
            <p key={row.label} className="ml-5">
              - <b>{row.label}</b>&nbsp;&nbsp;: {row.nilai}
            </p>
          ))}
        </li>
        {tindakLanjut && <li className="text-justify">{tindakLanjut}</li>}
        {rekomendasiLainnya.map((line, idx) => (
          <li key={idx} className="text-justify">{line}</li>
        ))}
      </ol>
      <p className="mt-5 text-justify">
        Demikian berita acara ini dibuat untuk digunakan sebagaimana mestinya.
      </p>
      <p>
        {d.kotaBeritaAcara || 'Jakarta'}, {formatTanggalPanjangId(d.tanggalBeritaAcara)}
      </p>
      <div data-pdf-block="signatories">
        <div className="mt-2 grid grid-cols-3 gap-2">
          <div>
            <p>Pembuat Laporan,</p>
            {sigBlock(0, d.namaPembuatLaporan, d.jabatanPembuatLaporan)}
          </div>
          <div className="col-span-2">
            <p className="text-center">Pelaksana Kegiatan</p>
            <div className="grid grid-cols-2 gap-2">
              {sigBlock(1, d.namaPelaksana1, d.jabatanPelaksana1)}
              {sigBlock(2, d.namaPelaksana2, d.jabatanPelaksana2)}
            </div>
          </div>
        </div>
        <p className="mt-9 text-center">Mengetahui</p>
        <div className="grid grid-cols-2 gap-2">
          {sigBlock(3, d.namaMengetahui1, d.jabatanMengetahui1)}
          {sigBlock(4, d.namaMengetahui2, d.jabatanMengetahui2)}
        </div>
      </div>
      {report.exporterSignature && (
        <div data-pdf-block="exporter-signature" className="pt-5">
          <p className="font-bold">Tanda Tangan Export</p>
          <p className="mt-2">Di-export dan ditandatangani oleh:</p>
          <div className="min-h-[54px] flex items-center py-1">
            {report.exporterSignature.signatureDataUrl && (
              <SignatureImageOrText
                value={report.exporterSignature.signatureDataUrl}
                alt={`Tanda tangan ${report.exporterSignature.name}`}
                className="max-h-12 w-auto max-w-[180px] object-contain"
              />
            )}
          </div>
          <p className="font-bold border-t border-black pt-1 inline-block pr-10">
            {report.exporterSignature.name}
          </p>
          <p className="text-[10px]">
            Ditandatangani: {formatSignatureDateTime(report.exporterSignature.signedAt)} WIB
          </p>
        </div>
      )}
      {report.verifierSignature && (
        <div data-pdf-block="verifier-signature" className="pt-5">
          <p className="font-bold">Tanda Tangan Verifikator</p>
          <p className="mt-2">Diverifikasi dan ditandatangani oleh:</p>
          <div className="min-h-[54px] flex items-center py-1">
            {report.verifierSignature.signatureDataUrl && (
              <SignatureImageOrText
                value={report.verifierSignature.signatureDataUrl}
                alt={`Tanda tangan ${report.verifierSignature.name}`}
                className="max-h-12 w-auto max-w-[180px] object-contain"
              />
            )}
          </div>
          <p className="font-bold border-t border-black pt-1 inline-block pr-10">
            {report.verifierSignature.name}
          </p>
          <p className="text-[10px]">
            Ditandatangani: {formatSignatureDateTime(report.verifierSignature.signedAt)} WIB
          </p>
        </div>
      )}
      {foto.length > 0 && (
        <div data-pdf-block="dokumentasi" className="mt-10">
          <img src={logoUrl} alt="Mayapada Hospital" className="h-9 w-auto max-w-[150px] object-contain" />
          <h2 className="mt-7 mb-5 text-center text-[15px] font-bold">DOKUMENTASI</h2>
          <p>{formatTanggalPanjangId(d.dokumentasiTanggal || d.tanggalUji)}</p>
          <div className="mt-4 grid grid-cols-2">
            {foto.map((src, idx) => (
              <img
                key={idx}
                src={src}
                alt={`Dokumentasi uji hydrant ${idx + 1}`}
                className="w-full h-[250px] object-cover block"
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}


/**
 * Lembar pratinjau formulir izin kerja resmi (Hot Work Permit /
 * Formulir Izin Kerja umum / Working at Height Permit) mengikuti
 * dokumen unggahan pengguna. PDF diunduh dari lembar ini; markup
 * yang sama dipakai export HTML/Word.
 */
function WorkPermitFormSheet({
  report,
  logoUrl,
}: {
  report: PrintableReportData;
  logoUrl: string;
}) {
  if (!report.workPermitForm) return null;
  const html = buildWorkPermitFormMarkup(
    report.workPermitForm,
    report.documentNumber ?? '',
    logoUrl,
    { exporter: report.exporterSignature, verifier: report.verifierSignature },
    false,
    true
  );
  return <div data-pdf-block="work-permit-form" dangerouslySetInnerHTML={{ __html: html }} />;
}


/**
 * Lembar pratinjau formulir FRM/MHG/K3/021-00 PCRA mengikuti dokumen
 * unggahan pengguna (Letter potret). PDF diunduh dari lembar ini;
 * markup yang sama dipakai export HTML/Word.
 */
function PcraFrm021FormSheet({
  report,
  logoUrl,
}: {
  report: PrintableReportData;
  logoUrl: string;
}) {
  if (!report.pcraFrm021Form) return null;
  const html = buildPcraFrm021FormMarkup(
    report.pcraFrm021Form,
    report.documentNumber ?? '',
    logoUrl,
    { exporter: report.exporterSignature, verifier: report.verifierSignature },
    false,
    true
  );
  return <div data-pdf-block="pcra-frm021-form" dangerouslySetInnerHTML={{ __html: html }} />;
}

/**
 * Lembar pratinjau lima Dokumen Pasca Bencana mengikuti formulir
 * unggahan pengguna. PDF diunduh dari lembar ini (markup yang sama
 * dengan export HTML/Word), orientasi dan ukuran kertas mengikuti
 * formulirnya (036 landscape Letter, 037 A4, 038/039 Letter).
 */
function PascaBencanaFormSheet({
  report,
  logoUrl,
}: {
  report: PrintableReportData;
  logoUrl: string;
}) {
  if (!report.pascaBencanaForm) return null;
  const html = buildPascaBencanaFormMarkup(
    report.pascaBencanaForm,
    report.documentNumber ?? '',
    logoUrl,
    { exporter: report.exporterSignature, verifier: report.verifierSignature },
    false,
    true
  );
  return <div data-pdf-block="pasca-bencana-form" dangerouslySetInnerHTML={{ __html: html }} />;
}


/**
 * Lembar pratinjau ceklis Emergency Call Lift mengikuti ceklis
 * unggahan pengguna (A4 potret). PDF diunduh dari lembar ini;
 * markup yang sama dipakai export HTML/Word, termasuk tanda tangan
 * bertahap Unit Head/Kadept dari verifikasi periode.
 */
function EmergencyCallLiftFormSheet({
  report,
  logoUrl,
}: {
  report: PrintableReportData;
  logoUrl: string;
}) {
  if (!report.emergencyCallLift) return null;
  const [py, pm] = report.emergencyCallLift.periode.split('-').map(Number);
  let staged:
    | {
        unitHead?: { name: string; title: string; signedAt: string; signatureDataUrl?: string } | null;
        kadept?: { name: string; title: string; signedAt: string; signatureDataUrl?: string } | null;
      }
    | undefined;
  try {
    const raw = window.localStorage.getItem('mhkn_hse_portal_store_v1');
    const parsed = raw
      ? (JSON.parse(raw) as { checklistVerifications?: Record<string, unknown> })
      : null;
    const entry = parsed?.checklistVerifications?.[`emergency-call-lift:${py}-${pm}`] as
      | {
          verifiedBy?: string;
          verifiedAt?: string;
          unitHead?: { name: string; title: string; signedAt: string; signatureDataUrl?: string };
          kadept?: { name: string; title: string; signedAt: string; signatureDataUrl?: string };
        }
      | undefined;
    if (entry) {
      staged = {
        unitHead: entry.unitHead
          ? { ...entry.unitHead, signedAt: new Date(entry.unitHead.signedAt).toLocaleString('id-ID') }
          : entry.verifiedBy
            ? {
                name: entry.verifiedBy,
                title: 'Unit Head HSE',
                signedAt: entry.verifiedAt
                  ? new Date(entry.verifiedAt).toLocaleString('id-ID')
                  : '',
              }
            : null,
        kadept: entry.kadept
          ? { ...entry.kadept, signedAt: new Date(entry.kadept.signedAt).toLocaleString('id-ID') }
          : null,
      };
    }
  } catch {
    staged = undefined;
  }
  const html = buildEmergencyCallLiftMarkup(
    report.emergencyCallLift,
    report.documentNumber ?? '',
    logoUrl,
    { exporter: report.exporterSignature, verifier: report.verifierSignature },
    false,
    staged,
    true
  );
  return <div data-pdf-block="emergency-call-lift-form" dangerouslySetInnerHTML={{ __html: html }} />;
}

/**
 * Lembar pratinjau Formulir Pemantauan Tangga Darurat
 * MHKN/K3/031/2025-00 mengikuti formulir unggahan pengguna
 * (A4 potret, satu halaman). PDF diunduh dari lembar ini; markup
 * yang sama dipakai export HTML/Word.
 */
function TanggaDaruratFormSheet({
  report,
  logoUrl,
}: {
  report: PrintableReportData;
  logoUrl: string;
}) {
  if (!report.tanggaDarurat) return null;
  const html = buildTanggaDaruratMarkup(report, logoUrl, false, true);
  return <div data-pdf-block="tangga-darurat-form" dangerouslySetInnerHTML={{ __html: html }} />;
}
