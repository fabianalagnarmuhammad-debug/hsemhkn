import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  FileDown,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Loader2,
  PenTool,
  X,
} from 'lucide-react';
import type { IncidentReport, SessionUser } from '../types/hse';
import {
  buildInvestigationDocumentReport,
  downloadExcelReport,
  downloadInvestigationWordDocx,
  downloadPdfFromPreviewElement,
  resolvePngLogoDataUrl,
} from '../utils/exportHelpers';
import {
  INCIDENT_TYPE_CATALOG,
  collectBloodCheckLabAttachments,
  evaluateBloodFollowUpStatus,
  normalizeBloodCheckRounds,
  resolveB3SpillFormData,
  resolveIncidentType,
  resolveInvestigationPdca,
} from '../utils/incidentWorkflow';
import { displayInvestigationUnit } from '../utils/unitLabels';

import {
  formatIndonesianDateShort,
  formatVictimStatusLabel,
  resolveWorkAccidentFormData,
} from '../utils/workAccidentForm';
import { DigitalSignatureModal, SignatureImageOrText } from './DigitalSignaturePad';
import { K3Emblem } from './K3Emblem';
import { OFFICIAL_MAYAPADA_LOGO_URL } from './MayapadaLogo';

type InvestigationSignTarget =
  | 'investigation_k3'
  | 'investigation_ppi'
  | 'investigation_qrm'
  | 'investigation_hc';

interface InvestigationReportPreviewModalProps {
  incident: IncidentReport | null;
  preparedBy: string;
  user?: SessionUser;
  customLogoUrl?: string | null;
  onSaveSignature?: (
    incidentId: string,
    target: InvestigationSignTarget,
    signatureDataUrl: string
  ) => Promise<void>;
  onClose: () => void;
}

export function InvestigationReportPreviewModal({
  incident,
  preparedBy,
  user,
  customLogoUrl,
  onSaveSignature,
  onClose,
}: InvestigationReportPreviewModalProps) {
  const [resolvedLogoUrl, setResolvedLogoUrl] = useState<string>(
    customLogoUrl || OFFICIAL_MAYAPADA_LOGO_URL
  );
  const [exportingFormat, setExportingFormat] = useState<'pdf' | 'word' | 'excel' | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [signModalTarget, setSignModalTarget] = useState<InvestigationSignTarget | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    const src = customLogoUrl || OFFICIAL_MAYAPADA_LOGO_URL;
    resolvePngLogoDataUrl(src).then((pngDataUrl) => {
      if (active) setResolvedLogoUrl(pngDataUrl);
    });
    return () => {
      active = false;
    };
  }, [customLogoUrl]);

  if (!incident || !incident.investigationReport) return null;

  const incType = resolveIncidentType(incident);
  const typeMeta = INCIDENT_TYPE_CATALOG[incType];
  const inv = incident.investigationReport;
  const pdca = resolveInvestigationPdca(inv);
  const workForm = resolveWorkAccidentFormData(incident);
  const b3Form = resolveB3SpillFormData(incident);
  const reportData = buildInvestigationDocumentReport(incident, preparedBy);
  const bloodRounds =
    incType === 'tertusuk_jarum' && incident.bloodCheck
      ? normalizeBloodCheckRounds(incident.bloodCheck)
      : [];
  const labAttachments =
    incType === 'tertusuk_jarum' && incident.bloodCheck
      ? collectBloodCheckLabAttachments(incident.bloodCheck)
      : [];
  const evidenceItems = inv.evidenceAttachments ?? [];

  const canSignK3 = Boolean(onSaveSignature && user?.role === 'ADMIN');
  const canSignPpi = Boolean(
    onSaveSignature &&
      (user?.role === 'ADMIN' || (user?.role === 'VERIFIKATOR' && user.unit === 'PPI'))
  );
  const canSignQrm = Boolean(
    onSaveSignature &&
      (user?.role === 'ADMIN' || (user?.role === 'VERIFIKATOR' && user.unit === 'QR'))
  );
  const canSignHc = Boolean(
    onSaveSignature &&
      (user?.role === 'ADMIN' || (user?.role === 'VERIFIKATOR' && user.unit === 'Human Capital'))
  );

  const handleDownloadPdf = async () => {
    if (!sheetRef.current) return;
    setExportingFormat('pdf');
    setExportError(null);
    try {
      await downloadPdfFromPreviewElement(sheetRef.current, reportData.filenameBase, 6);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Gagal membuat file PDF.');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleDownloadWord = async () => {
    setExportingFormat('word');
    setExportError(null);
    try {
      const pngLogo = await resolvePngLogoDataUrl(resolvedLogoUrl);
      await downloadInvestigationWordDocx(incident, pngLogo, reportData.filenameBase);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Gagal membuat file Word (.docx).');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleDownloadExcel = async () => {
    setExportingFormat('excel');
    setExportError(null);
    try {
      await downloadExcelReport(reportData, {
        customTitle: reportData.title,
        customLogoUrl: resolvedLogoUrl,
        templateStyle: 'lengkap',
        totalRowCount: reportData.rows.length,
      });
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Gagal membuat file Excel (.xlsx).');
    } finally {
      setExportingFormat(null);
    }
  };

  let sectionIdx = 1;
  const nextSectionLetter = () => {
    const letter = String.fromCharCode(65 + sectionIdx);
    sectionIdx += 1;
    return letter;
  };

  const bloodSectionLetter = incType === 'tertusuk_jarum' && incident.bloodCheck ? nextSectionLetter() : null;
  const findingsSectionLetter = inv.unitFindings.length > 0 ? nextSectionLetter() : null;
  const pdcaSectionLetter = nextSectionLetter();
  const evidenceSectionLetter = evidenceItems.length > 0 ? nextSectionLetter() : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs overflow-y-auto p-3 sm:p-6 flex justify-center items-start"
      role="dialog"
      aria-modal="true"
      aria-label="Pratinjau Laporan Hasil Investigasi Insiden"
    >
      <div className="w-full min-w-0 max-w-5xl bg-white dark:bg-[#111C2E] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Toolbar */}
        <div className="no-print px-5 py-4 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-display font-bold text-sm text-slate-900 dark:text-white">
              Laporan Hasil Investigasi Insiden — {inv.reportNumber}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Gabungan Laporan Insiden Awal, PDCA ({typeMeta.investigatorsLabel}) &amp; Verifikasi
              Akhir Human Capital (HC)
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
              aria-label="Tutup pratinjau laporan investigasi"
              className="p-2 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {exportError && (
          <div className="mx-5 mt-4 rounded-lg px-3.5 py-2 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs font-medium text-red-900 dark:text-red-200">
            {exportError}
          </div>
        )}

        {/* White Paper Combined Investigation Document */}
        <div className="bg-slate-100/75 dark:bg-slate-950/75 p-3 sm:p-6">
          <div
            ref={sheetRef}
            className="bg-white text-slate-900 rounded-xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-4 text-[12px] leading-snug"
          >
            {/* Letterhead */}
            <div
              data-pdf-block="letterhead"
              className="flex items-center justify-between gap-4 pb-2 border-b-2 border-[#0054A6]"
            >
              <img
                src={resolvedLogoUrl}
                alt="Logo Resmi Mayapada Hospital Kuningan (MHKN)"
                referrerPolicy="no-referrer"
                className="h-9 w-auto object-contain shrink-0"
              />
              <div className="text-center flex-1">
                <h2 className="font-display font-bold text-sm sm:text-base tracking-wide text-slate-900">
                  LAPORAN HASIL INVESTIGASI INSIDEN
                </h2>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {typeMeta.label} · Mayapada Hospital Kuningan (MHKN)
                </p>
              </div>
              <K3Emblem className="w-10 h-10 shrink-0" />
            </div>

            {/* Section A: Ringkasan Laporan Insiden Awal */}
            <div data-pdf-block="initial-report" className="space-y-2">
              <h3 className="font-display font-bold text-xs tracking-wide text-slate-900 pb-1 border-b border-slate-300">
                A. RINGKASAN LAPORAN INSIDEN AWAL ({typeMeta.docCode})
              </h3>
              <table className="w-full border border-slate-400 border-collapse text-xs">
                <tbody>
                  <tr>
                    <td className="py-1.5 px-3 bg-slate-50 font-semibold w-1/3 border border-slate-300">
                      Judul / Ringkasan Insiden
                    </td>
                    <td className="py-1.5 px-3 border border-slate-300">
                      {incident.reportTitle || incident.title}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-3 bg-slate-50 font-semibold border border-slate-300">
                      Waktu &amp; Lokasi Kejadian
                    </td>
                    <td className="py-1.5 px-3 border border-slate-300">
                      {new Date(incident.occurredAt).toLocaleString('id-ID', {
                        dateStyle: 'long',
                        timeStyle: 'short',
                      })}{' '}
                      · <strong>{incident.location}</strong>
                    </td>
                  </tr>
                  {incident.investigationDeadline && (
                    <tr>
                      <td className="py-1.5 px-3 bg-slate-50 font-semibold border border-slate-300">
                        Tenggat / Deadline Investigasi
                      </td>
                      <td className="py-1.5 px-3 border border-slate-300 font-semibold text-[#0054A6]">
                        {formatIndonesianDateShort(incident.investigationDeadline)}
                        {incident.investigationDeadlineSetBy
                          ? ` (Ditetapkan oleh ${incident.investigationDeadlineSetBy})`
                          : ''}
                      </td>
                    </tr>
                  )}
                  {incType === 'tumpahan_b3' ? (
                    <>
                      <tr>
                        <td className="py-1.5 px-3 bg-slate-50 font-semibold border border-slate-300">
                          Pelapor &amp; Unit
                        </td>
                        <td className="py-1.5 px-3 border border-slate-300">
                          {b3Form.namaPelapor} ({b3Form.departemenUnit})
                        </td>
                      </tr>
                      <tr>
                        <td className="py-1.5 px-3 bg-slate-50 font-semibold border border-slate-300">
                          Bahan B3 / Jenis Kejadian
                        </td>
                        <td className="py-1.5 px-3 border border-slate-300">
                          <strong>{b3Form.namaB3Limbah || '-'}</strong> ({b3Form.jenisB3.join(', ') || '-'}) ·{' '}
                          {b3Form.jenisKejadian.join(', ') || '-'} · Mengenai seseorang:{' '}
                          {b3Form.mengenaiSeseorang || '-'}
                        </td>
                      </tr>
                    </>
                  ) : (
                    <>
                      <tr>
                        <td className="py-1.5 px-3 bg-slate-50 font-semibold border border-slate-300">
                          Korban / Status &amp; Unit Kerja
                        </td>
                        <td className="py-1.5 px-3 border border-slate-300">
                          <strong>{workForm.nama || incident.affectedPerson || '-'}</strong> ·{' '}
                          {formatVictimStatusLabel(workForm)} ·{' '}
                          {workForm.unitKerjaBagian || incident.unitPelapor}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-1.5 px-3 bg-slate-50 font-semibold border border-slate-300">
                          Akibat pada Petugas / Paparan
                        </td>
                        <td className="py-1.5 px-3 border border-slate-300">
                          {workForm.akibatPetugas || '-'}
                          {workForm.bahanPaparan ? ` · Bahan Paparan: ${workForm.bahanPaparan}` : ''}
                          {workForm.sumberPaparanInfeksi
                            ? ` · Sumber Infeksi: ${workForm.sumberPaparanInfeksi}`
                            : ''}
                        </td>
                      </tr>
                    </>
                  )}
                  <tr>
                    <td className="py-1.5 px-3 bg-slate-50 font-semibold border border-slate-300">
                      Kronologis Kejadian
                    </td>
                    <td className="py-1.5 px-3 border border-slate-300 whitespace-pre-wrap">
                      {incident.description}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-3 bg-slate-50 font-semibold border border-slate-300">
                      Penanganan Awal di Lapangan
                    </td>
                    <td className="py-1.5 px-3 border border-slate-300 whitespace-pre-wrap">
                      {incident.immediateAction}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Section B (Needlestick only): Pemantauan Cek Darah 3 Bulan Sekali (3x) + Hasil Lab + Evaluasi HSE */}
            {bloodSectionLetter && incident.bloodCheck && (
              <div data-pdf-block="blood-check" className="space-y-2.5">
                <h3 className="font-display font-bold text-xs tracking-wide text-slate-900 pb-1 border-b border-slate-300">
                  {bloodSectionLetter}. PEMANTAUAN CEK DARAH BERKALA (3 BULAN SEKALI · MAKS. 3×)
                </h3>
                <p className="text-[11px] text-slate-600">
                  Status Pemantauan:{' '}
                  <strong className="text-slate-900">
                    {evaluateBloodFollowUpStatus(incident.bloodCheck).label}
                  </strong>
                </p>

                <div
                  tabIndex={0}
                  role="region"
                  aria-label="Tabel pemeriksaan darah, dapat digeser ke samping untuk melihat seluruh kolom"
                  className="overflow-x-auto preview-horizontal-scroll max-w-full rounded-sm focus:outline-none focus:ring-2 focus:ring-[#0054A6]/40"
                >
                <table className="w-full min-w-[560px] print:min-w-0 border border-slate-400 border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-[#EEF5FC] text-[#003B73]">
                      <th className="py-1.5 px-2.5 border border-slate-300 text-left">Tahap Pemeriksaan</th>
                      <th className="py-1.5 px-2.5 border border-slate-300 text-left">Jadwal / Tanggal</th>
                      <th className="py-1.5 px-2.5 border border-slate-300 text-left">Hasil Lab</th>
                      <th className="py-1.5 px-2.5 border border-slate-300 text-left">Catatan &amp; Lampiran Lab</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="py-1.5 px-2.5 border border-slate-300 font-semibold">
                        Cek Darah Awal (Baseline)
                      </td>
                      <td className="py-1.5 px-2.5 border border-slate-300 font-mono">
                        {formatIndonesianDateShort(incident.bloodCheck.initialCheckDate)}
                      </td>
                      <td className="py-1.5 px-2.5 border border-slate-300 font-semibold">
                        {incident.bloodCheck.initialCheckDone ? 'Selesai' : 'Belum Tercatat'}
                      </td>
                      <td className="py-1.5 px-2.5 border border-slate-300">
                        {incident.bloodCheck.initialCheckResult || '-'}
                        {incident.bloodCheck.initialLabAttachment && (
                          <span className="block text-[10px] text-[#0054A6] font-mono mt-0.5 break-all">
                            Lampiran Lab: {incident.bloodCheck.initialLabAttachment.fileName}
                          </span>
                        )}
                      </td>
                    </tr>
                    {bloodRounds.map((r) => (
                      <tr key={r.round} className={r.resultStatus === 'Tidak Diperlukan' ? 'bg-slate-50/80 text-slate-500' : ''}>
                        <td className="py-1.5 px-2.5 border border-slate-300 font-semibold">{r.label}</td>
                        <td className="py-1.5 px-2.5 border border-slate-300 font-mono">
                          Jadwal: {formatIndonesianDateShort(r.dueDate)}
                          {r.checkDate ? `\nCek: ${formatIndonesianDateShort(r.checkDate)}` : ''}
                        </td>
                        <td className="py-1.5 px-2.5 border border-slate-300 font-semibold">
                          {r.resultStatus === 'Negatif' ? (
                            <span className="text-emerald-700">Negatif</span>
                          ) : r.resultStatus === 'Tidak Diperlukan' ? (
                            <span className="text-slate-500 italic">Tidak Diperlukan (Hasil Sudah Negatif)</span>
                          ) : (
                            r.resultStatus
                          )}
                        </td>
                        <td className="py-1.5 px-2.5 border border-slate-300">
                          {r.resultNote || '-'}
                          {r.labAttachment && (
                            <span className="block text-[10px] text-[#0054A6] font-mono mt-0.5 break-all">
                              Lampiran Lab: {r.labAttachment.fileName}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>

                {(incident.bloodCheck.k3NegativeVerified || incident.bloodCheck.k3EvaluationNote) && (
                  <div className="p-3 rounded-lg border border-emerald-300 bg-emerald-50/70 text-xs space-y-1">
                    <p className="font-bold text-emerald-900 inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                      <span>
                        Verifikasi &amp; Evaluasi Unit HSE (Hasil Lab Negatif)
                      </span>
                    </p>
                    {incident.bloodCheck.k3NegativeVerifiedBy && (
                      <p className="text-[11px] text-emerald-800">
                        Diverifikasi oleh <strong>{incident.bloodCheck.k3NegativeVerifiedBy}</strong>
                        {incident.bloodCheck.k3NegativeVerifiedAt
                          ? ` pada ${new Date(incident.bloodCheck.k3NegativeVerifiedAt).toLocaleDateString('id-ID')}`
                          : ''}
                      </p>
                    )}
                    {incident.bloodCheck.k3EvaluationNote && (
                      <p className="text-slate-800 whitespace-pre-wrap">
                        <strong>Evaluasi HSE:</strong> {incident.bloodCheck.k3EvaluationNote}
                      </p>
                    )}
                  </div>
                )}

                {labAttachments.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <p className="font-semibold text-[11px] text-slate-800">
                      Lampiran Hasil Laboratorium Cek Darah ({labAttachments.length} berkas):
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {labAttachments.map((item, idx) => (
                        <div
                          key={`${item.roundLabel}-${idx}`}
                          className="p-2.5 rounded-lg border border-slate-300 bg-slate-50/50 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-semibold text-[#0054A6]">{item.roundLabel}</span>
                            <span className="font-mono text-[10px] text-slate-500">
                              {formatIndonesianDateShort(item.checkDate)} · {item.resultStatus}
                            </span>
                          </div>
                          {item.attachment.mimeType.startsWith('image/') && item.attachment.dataUrl ? (
                            <img
                              src={item.attachment.dataUrl}
                              alt={item.attachment.fileName}
                              className="w-full max-h-48 object-contain rounded border border-slate-200 bg-white"
                            />
                          ) : (
                            <div className="p-2 rounded bg-white border border-slate-200 text-[11px] font-mono text-slate-700 flex items-center justify-between gap-2">
                              <span className="truncate">{item.attachment.fileName}</span>
                              {item.attachment.dataUrl && (
                                <a
                                  href={item.attachment.dataUrl}
                                  download={item.attachment.fileName}
                                  className="no-print text-[#0054A6] font-sans font-semibold hover:underline shrink-0"
                                >
                                  Unduh PDF
                                </a>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Section C: Temuan Unit Investigasi */}
            {findingsSectionLetter && (
              <div data-pdf-block="unit-findings" className="space-y-2">
                <h3 className="font-display font-bold text-xs tracking-wide text-slate-900 pb-1 border-b border-slate-300">
                  {findingsSectionLetter}. TEMUAN INVESTIGASI PER UNIT ({typeMeta.investigatorsLabel})
                </h3>
                <div className="space-y-2">
                  {inv.unitFindings.map((uf) => (
                    <div
                      key={uf.unit}
                      className="p-3 rounded-lg border border-slate-300 bg-slate-50/50 space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#0054A6]">Unit {displayInvestigationUnit(uf.unit)}</span>
                        <span className="text-[11px] text-slate-500 font-mono">
                          {uf.investigatorName} ·{' '}
                          {new Date(uf.submittedAt).toLocaleDateString('id-ID')}
                        </span>
                      </div>
                      <p className="text-slate-800 whitespace-pre-wrap">
                        <strong>Temuan:</strong> {uf.findings}
                      </p>
                      {uf.recommendation && (
                        <p className="text-slate-700 whitespace-pre-wrap">
                          <strong>Rekomendasi:</strong> {uf.recommendation}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Section PDCA: Plan · Do · Check · Action */}
            <div data-pdf-block="investigation-summary" className="space-y-2.5">
              <h3 className="font-display font-bold text-xs tracking-wide text-slate-900 pb-1 border-b border-slate-300">
                {pdcaSectionLetter}. ANALISIS &amp; TINDAK LANJUT INVESTIGASI — PLAN · DO · CHECK · ACTION (PDCA)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-lg border border-sky-300 bg-sky-50/40 space-y-1">
                  <p className="font-bold text-[#0054A6]">
                    1. PLAN — Perencanaan &amp; Identifikasi Masalah
                  </p>
                  <p className="text-slate-800 whitespace-pre-wrap">{pdca.plan || '-'}</p>
                </div>
                <div className="p-3 rounded-lg border border-emerald-300 bg-emerald-50/40 space-y-1">
                  <p className="font-bold text-[#007A3D]">
                    2. DO — Pelaksanaan Tindakan Perbaikan
                  </p>
                  <p className="text-slate-800 whitespace-pre-wrap">{pdca.doAction || '-'}</p>
                </div>
                <div className="p-3 rounded-lg border border-amber-300 bg-amber-50/40 space-y-1">
                  <p className="font-bold text-amber-800">
                    3. CHECK — Pemeriksaan &amp; Evaluasi Efektivitas
                  </p>
                  <p className="text-slate-800 whitespace-pre-wrap">{pdca.checkEvaluation || '-'}</p>
                </div>
                <div className="p-3 rounded-lg border border-indigo-300 bg-indigo-50/40 space-y-1">
                  <p className="font-bold text-indigo-800">
                    4. ACTION — Tindak Lanjut &amp; Standardisasi
                  </p>
                  <p className="text-slate-800 whitespace-pre-wrap">{pdca.actionFollowUp || '-'}</p>
                </div>
              </div>
            </div>

            {/* Section Evidence Photos / Documentation */}
            {evidenceSectionLetter && (
              <div data-pdf-block="evidence-gallery" className="space-y-2">
                <h3 className="font-display font-bold text-xs tracking-wide text-slate-900 pb-1 border-b border-slate-300">
                  {evidenceSectionLetter}. BUKTI FOTO &amp; DOKUMENTASI INVESTIGASI ({evidenceItems.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {evidenceItems.map((ev, idx) => (
                    <div
                      key={ev.id || `${ev.fileName}-${idx}`}
                      className="p-2.5 rounded-lg border border-slate-300 bg-slate-50/40 space-y-1.5"
                    >
                      {ev.mimeType.startsWith('image/') && ev.dataUrl ? (
                        <img
                          src={ev.dataUrl}
                          alt={ev.caption || ev.fileName}
                          className="w-full max-h-52 object-contain rounded border border-slate-200 bg-white"
                        />
                      ) : (
                        <div className="p-3 rounded bg-white border border-slate-200 flex items-center justify-between gap-2 text-[11px]">
                          <span className="inline-flex items-center gap-1.5 font-mono truncate">
                            <ImageIcon className="w-4 h-4 text-[#0054A6] shrink-0" />
                            <span className="truncate">{ev.fileName}</span>
                          </span>
                          {ev.dataUrl && (
                            <a
                              href={ev.dataUrl}
                              download={ev.fileName}
                              className="no-print text-[#0054A6] font-sans font-semibold hover:underline shrink-0"
                            >
                              Unduh
                            </a>
                          )}
                        </div>
                      )}
                      <p className="text-[11px] text-slate-700 font-medium">
                        {ev.caption || ev.fileName}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tanda tangan: Unit HSE & HC; PPI/QRM hanya tertusuk jarum, Kepala Unit QRM juga pada tumpahan B3 */}
            <div
              data-pdf-block="signatories"
              className={`pt-4 border-t border-slate-300 grid grid-cols-2 gap-4 text-center text-[11px] ${
              incType === 'tertusuk_jarum'
                ? 'sm:grid-cols-4'
                : incType === 'tumpahan_b3'
                  ? 'sm:grid-cols-3'
                  : 'sm:grid-cols-2'
            }`}
            >
              <div className="space-y-1">
                <p className="text-slate-600">Disusun Oleh,</p>
                <p className="font-bold text-slate-900">Unit Head HSE</p>
                <div className="min-h-[60px] flex flex-col items-center justify-center gap-1 py-1">
                  {inv.k3SignatureDataUrl ? (
                    <SignatureImageOrText
                      value={inv.k3SignatureDataUrl}
                      alt={`Tanda tangan ${inv.createdBy}`}
                      className="max-h-14 w-auto max-w-[130px] object-contain mx-auto"
                    />
                  ) : (
                    <span className="font-display italic font-semibold text-slate-800">
                      {inv.createdBy}
                    </span>
                  )}
                  {canSignK3 && (
                    <button
                      type="button"
                      onClick={() => setSignModalTarget('investigation_k3')}
                      className="no-print px-2 py-0.5 rounded border border-[#0054A6]/30 bg-[#0054A6]/10 hover:bg-[#0054A6]/20 text-[#0054A6] text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <PenTool className="w-2.5 h-2.5" />
                      <span>{inv.k3SignatureDataUrl ? 'Ubah TTD' : 'TTD HSE'}</span>
                    </button>
                  )}
                </div>
                <p className="font-semibold text-slate-900 border-t border-slate-400 pt-1">
                  {inv.createdBy}
                </p>
                <p className="text-[10px] font-mono text-slate-500">
                  {inv.createdAt ? new Date(inv.createdAt).toLocaleDateString('id-ID') : '-'}
                </p>
              </div>

              {/* PPI hanya untuk Pelaporan Insiden Tertusuk Jarum */}
              {incType === 'tertusuk_jarum' && (
                <div className="space-y-1">
                  <p className="text-slate-600">Mengetahui / Tim,</p>
                  <p className="font-bold text-slate-900">Unit PPI</p>
                  <div className="min-h-[60px] flex flex-col items-center justify-center gap-1 py-1">
                    {inv.ppiSignatureDataUrl ? (
                      <SignatureImageOrText
                        value={inv.ppiSignatureDataUrl}
                        alt={`Tanda tangan ${inv.ppiSignedBy || 'Unit PPI'}`}
                        className="max-h-14 w-auto max-w-[130px] object-contain mx-auto"
                      />
                    ) : (
                      <span className="text-[10.5px] text-slate-400">(Belum TTD)</span>
                    )}
                    {canSignPpi && (
                      <button
                        type="button"
                        onClick={() => setSignModalTarget('investigation_ppi')}
                        className="no-print px-2 py-0.5 rounded border border-sky-600/30 bg-sky-600/10 hover:bg-sky-600/20 text-sky-700 text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <PenTool className="w-2.5 h-2.5" />
                        <span>{inv.ppiSignatureDataUrl ? 'Ubah TTD' : 'TTD PPI'}</span>
                      </button>
                    )}
                  </div>
                  <p className="font-semibold text-slate-900 border-t border-slate-400 pt-1">
                    {inv.ppiSignedBy || '........................'}
                  </p>
                  <p className="text-[10px] font-mono text-slate-500">
                    {inv.ppiSignedAt
                      ? new Date(inv.ppiSignedAt).toLocaleDateString('id-ID')
                      : 'Unit PPI'}
                  </p>
                </div>
              )}

              {/* QRM: tertusuk jarum (Unit QRM) & tumpahan B3 (Kepala Unit QRM) */}
              {(incType === 'tertusuk_jarum' || incType === 'tumpahan_b3') && (
                <div className="space-y-1">
                  <p className="text-slate-600">Mengetahui / Tim,</p>
                  <p className="font-bold text-slate-900">
                    {incType === 'tumpahan_b3' ? 'Kepala Unit QRM' : 'Unit QRM'}
                  </p>
                  <div className="min-h-[60px] flex flex-col items-center justify-center gap-1 py-1">
                    {inv.qrmSignatureDataUrl ? (
                      <SignatureImageOrText
                        value={inv.qrmSignatureDataUrl}
                        alt={`Tanda tangan ${inv.qrmSignedBy || 'Unit QRM'}`}
                        className="max-h-14 w-auto max-w-[130px] object-contain mx-auto"
                      />
                    ) : (
                      <span className="text-[10.5px] text-slate-400">(Belum TTD)</span>
                    )}
                    {canSignQrm && (
                      <button
                        type="button"
                        onClick={() => setSignModalTarget('investigation_qrm')}
                        className="no-print px-2 py-0.5 rounded border border-indigo-600/30 bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-700 text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <PenTool className="w-2.5 h-2.5" />
                        <span>{inv.qrmSignatureDataUrl ? 'Ubah TTD' : 'TTD QRM'}</span>
                      </button>
                    )}
                  </div>
                  <p className="font-semibold text-slate-900 border-t border-slate-400 pt-1">
                    {inv.qrmSignedBy || '........................'}
                  </p>
                  <p className="text-[10px] font-mono text-slate-500">
                    {inv.qrmSignedAt
                      ? new Date(inv.qrmSignedAt).toLocaleDateString('id-ID')
                      : incType === 'tumpahan_b3' ? 'Kepala Unit QRM' : 'Unit QRM'}
                  </p>
                </div>
              )}

              <div className="space-y-1">
                <p className="text-slate-600">Diverifikasi Oleh,</p>
                <p className="font-bold text-slate-900">Human Capital (HC)</p>
                <div className="min-h-[60px] flex flex-col items-center justify-center gap-1 py-1">
                  {inv.hcSignatureDataUrl ? (
                    <SignatureImageOrText
                      value={inv.hcSignatureDataUrl}
                      alt={`Tanda tangan ${inv.hcVerifiedBy || 'Human Capital'}`}
                      className="max-h-14 w-auto max-w-[130px] object-contain mx-auto"
                    />
                  ) : inv.hcVerificationStatus === 'Terverifikasi' ? (
                    <span className="font-display italic font-semibold text-emerald-700">
                      Terverifikasi — {inv.hcVerifiedBy}
                    </span>
                  ) : (
                    <span className="text-[10.5px] text-slate-400">
                      ({inv.hcVerificationStatus})
                    </span>
                  )}
                  {canSignHc && (
                    <button
                      type="button"
                      onClick={() => setSignModalTarget('investigation_hc')}
                      className="no-print px-2 py-0.5 rounded border border-[#00A651]/30 bg-[#00A651]/10 hover:bg-[#00A651]/20 text-[#007A3D] text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <PenTool className="w-2.5 h-2.5" />
                      <span>{inv.hcSignatureDataUrl ? 'Ubah TTD' : 'TTD HC'}</span>
                    </button>
                  )}
                </div>
                <p className="font-semibold text-slate-900 border-t border-slate-400 pt-1">
                  {inv.hcVerifiedBy || '........................'}
                </p>
                <p className="text-[10px] font-mono text-slate-500">
                  {inv.hcVerifiedAt
                    ? new Date(inv.hcVerifiedAt).toLocaleDateString('id-ID')
                    : 'Menunggu HC'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <DigitalSignatureModal
        open={signModalTarget !== null}
        title={
          signModalTarget === 'investigation_k3'
            ? 'Tanda Tangan Digital — Unit HSE'
            : signModalTarget === 'investigation_ppi'
              ? 'Tanda Tangan Digital — Unit PPI'
              : signModalTarget === 'investigation_qrm'
                ? 'Tanda Tangan Digital — Unit QRM'
                : 'Tanda Tangan Digital — Human Capital (HC)'
        }
        signerName={
          signModalTarget === 'investigation_k3'
            ? inv.createdBy
            : signModalTarget === 'investigation_ppi'
              ? inv.ppiSignedBy || user?.name || 'Unit PPI'
              : signModalTarget === 'investigation_qrm'
                ? inv.qrmSignedBy || user?.name || 'Unit QRM'
                : inv.hcVerifiedBy || user?.name
        }
        initialValue={
          signModalTarget === 'investigation_k3'
            ? inv.k3SignatureDataUrl
            : signModalTarget === 'investigation_ppi'
              ? inv.ppiSignatureDataUrl
              : signModalTarget === 'investigation_qrm'
                ? inv.qrmSignatureDataUrl
                : inv.hcSignatureDataUrl
        }
        onClose={() => setSignModalTarget(null)}
        onSave={(pngDataUrl) => {
          if (signModalTarget && onSaveSignature) {
            onSaveSignature(incident.id, signModalTarget, pngDataUrl).catch((err) => {
              setExportError(err instanceof Error ? err.message : 'Gagal menyimpan tanda tangan.');
            });
          }
        }}
      />
    </div>
  );
}
