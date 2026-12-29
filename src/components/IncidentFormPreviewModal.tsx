import { useEffect, useRef, useState } from 'react';
import { FileDown, FileSpreadsheet, FileText, Loader2, PenTool, X } from 'lucide-react';
import type { IncidentReport, SessionUser } from '../types/hse';
import {
  buildB3SpillReport,
  buildSingleWorkAccidentReport,
  downloadB3SpillWordDocx,
  downloadExcelReport,
  downloadPdfFromPreviewElement,
  downloadWorkAccidentWordDocx,
  resolvePngLogoDataUrl,
} from '../utils/exportHelpers';
import {
  B3_EVENT_KIND_OPTIONS,
  B3_MATERIAL_OPTIONS,
  B3_SPILL_DOC_CODE,
  evaluateBloodFollowUpStatus,
  resolveB3SpillFormData,
  resolveIncidentType,
} from '../utils/incidentWorkflow';
import {
  FIRST_REPORTER_OPTIONS,
  INCIDENT_WORK_SCOPE_OPTIONS,
  KARYAWAN_TETAP_OPTIONS,
  KARYAWAN_TIDAK_TETAP_OPTIONS,
  OFFICER_IMPACT_OPTIONS,
  WORK_ACCIDENT_DOC_CODE,
  formatIndonesianDateShort,
  resolveWorkAccidentFormData,
} from '../utils/workAccidentForm';
import { DigitalSignatureModal, SignatureImageOrText } from './DigitalSignaturePad';
import { K3Emblem } from './K3Emblem';
import { OFFICIAL_MAYAPADA_LOGO_URL } from './MayapadaLogo';

type FormSignTarget =
  | 'form_pembuat'
  | 'form_penerima'
  | 'form_diketahui'
  | 'form_ppi'
  | 'form_qrm'
  | 'b3_pembuat'
  | 'b3_atasan'
  | 'b3_penerima'
  | 'b3_kepala_hse'
  | 'b3_kepala_qrm';

interface IncidentFormPreviewModalProps {
  incident: IncidentReport | null;
  preparedBy: string;
  user?: SessionUser;
  customLogoUrl?: string | null;
  onSaveSignature?: (
    incidentId: string,
    target: FormSignTarget,
    signatureDataUrl: string
  ) => Promise<void>;
  onClose: () => void;
}

export function IncidentFormPreviewModal({
  incident,
  preparedBy,
  user,
  customLogoUrl,
  onSaveSignature,
  onClose,
}: IncidentFormPreviewModalProps) {
  const [resolvedLogoUrl, setResolvedLogoUrl] = useState<string>(
    customLogoUrl || OFFICIAL_MAYAPADA_LOGO_URL
  );
  const [exportingFormat, setExportingFormat] = useState<'pdf' | 'word' | 'excel' | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [signTarget, setSignTarget] = useState<{ target: FormSignTarget; title: string; signerName?: string; currentValue?: string } | null>(null);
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

  if (!incident) return null;
  const canSignVerifier = Boolean(
    onSaveSignature && (user?.role === 'ADMIN' || user?.role === 'VERIFIKATOR')
  );

  const incType = resolveIncidentType(incident);
  const isB3 = incType === 'tumpahan_b3';
  const form = resolveWorkAccidentFormData(incident);
  const b3 = resolveB3SpillFormData(incident);
  const reportData = isB3
    ? buildB3SpillReport(incident, preparedBy)
    : buildSingleWorkAccidentReport(incident, preparedBy);

  const handleDownloadPdf = async () => {
    if (!sheetRef.current) return;
    setExportingFormat('pdf');
    setExportError(null);
    try {
      await downloadPdfFromPreviewElement(
        sheetRef.current,
        reportData.filenameBase,
        isB3 ? 6 : 10
      );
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
      if (isB3) {
        await downloadB3SpillWordDocx(incident, pngLogo, reportData.filenameBase);
      } else {
        await downloadWorkAccidentWordDocx(incident, pngLogo, reportData.filenameBase);
      }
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

  const bulletMark = (selected: boolean) => (
    <span
      className={`inline-flex items-center justify-center w-3.5 h-3.5 rounded-full border text-[9px] leading-none shrink-0 mt-0.5 ${
        selected
          ? 'border-[#0054A6] bg-[#0054A6] text-white font-bold'
          : 'border-slate-400 text-transparent'
      }`}
    >
      ✓
    </span>
  );

  const squareCheck = (selected: boolean) => (
    <span
      className={`inline-flex items-center justify-center w-3.5 h-3.5 border text-[10px] leading-none shrink-0 ${
        selected
          ? 'border-slate-900 bg-slate-900 text-white font-bold'
          : 'border-slate-600 text-transparent'
      }`}
    >
      ✓
    </span>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs overflow-y-auto p-3 sm:p-6 flex justify-center items-start"
      role="dialog"
      aria-modal="true"
      aria-label="Pratinjau Resmi Formulir Pelaporan Insiden"
    >
      <div className="w-full min-w-0 max-w-6xl bg-white dark:bg-[#111C2E] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Toolbar */}
        <div className="no-print px-5 py-4 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-display font-bold text-sm text-slate-900 dark:text-white">
              {isB3
                ? `Pratinjau Resmi — Formulir Laporan Tumpahan / Paparan B3 (${incident.code})`
                : `Pratinjau Resmi — Formulir Pelaporan Kecelakaan Kerja (${incident.code})`}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Dokumen {isB3 ? b3.docCode || B3_SPILL_DOC_CODE : form.docCode || WORK_ACCIDENT_DOC_CODE} ·
              Format sesuai formulir resmi rumah sakit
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
              aria-label="Tutup pratinjau formulir"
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

        {/* Crisp White Paper Sheet */}
        <div className="bg-slate-100/75 dark:bg-slate-950/75 p-3 sm:p-6">
          <div
            ref={sheetRef}
            className="bg-white text-slate-900 rounded-xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-4"
          >
            {isB3 ? (
              /* ==================== OFFICIAL B3 FORM PREVIEW (MH/2470/05/2021-00) ==================== */
              <div data-pdf-block="b3-sheet" className="space-y-4 text-[12px] leading-relaxed">
                <div className="flex flex-col items-center text-center gap-1.5">
                  <img
                    src={resolvedLogoUrl}
                    alt="Logo Resmi Mayapada Hospital"
                    referrerPolicy="no-referrer"
                    className="h-10 w-auto object-contain"
                  />
                  <h2 className="font-display font-bold text-sm sm:text-base tracking-wide text-slate-900 mt-1">
                    FORMULIR LAPORAN INVESTIGASI KEJADIAN TUMPAHAN B3 DAN LIMBAH B3
                  </h2>
                </div>

                <p className="text-xs text-slate-800">
                  Laporan Insiden Umum No. :{' '}
                  <span className="inline-block min-w-[180px] border-b border-slate-700 font-mono font-semibold px-1">
                    {b3.nomorInsidenUmum || incident.code}
                  </span>{' '}
                  <span className="text-slate-600">(diisi oleh sub komite keselamatan pasien)</span>
                </p>

                <div className="border border-slate-800 divide-y divide-slate-800">
                  {/* DATA PELAPOR */}
                  <div>
                    <div className="px-3 py-1.5 bg-slate-200/80 font-bold text-xs tracking-wide border-b border-slate-800">
                      DATA PELAPOR
                    </div>
                    <div className="p-3 space-y-2">
                      <div className="grid grid-cols-12 gap-2">
                        <span className="col-span-3">Nama</span>
                        <span className="col-span-9 border-b border-slate-400 font-medium">
                          : {b3.namaPelapor || '-'}
                        </span>
                      </div>
                      <div className="grid grid-cols-12 gap-2">
                        <span className="col-span-3">Departemen/Unit</span>
                        <span className="col-span-9 border-b border-slate-400 font-medium">
                          : {b3.departemenUnit || '-'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* RINCIAN KEJADIAN */}
                  <div>
                    <div className="px-3 py-1.5 bg-slate-200/80 font-bold text-xs tracking-wide border-b border-slate-800">
                      RINCIAN KEJADIAN
                    </div>
                    <div className="p-3 space-y-2.5">
                      <div className="grid grid-cols-12 gap-2">
                        <span className="col-span-3">Tanggal</span>
                        <span className="col-span-5 border-b border-slate-400 font-mono font-medium tabular-nums">
                          : {formatIndonesianDateShort(b3.tanggal)}
                        </span>
                        <span className="col-span-4 border-b border-slate-400 font-mono tabular-nums">
                          Jam : <strong>{b3.jam || '-'}</strong>
                        </span>
                      </div>
                      <div className="grid grid-cols-12 gap-2">
                        <span className="col-span-3">Lokasi</span>
                        <span className="col-span-9 border-b border-slate-400 font-medium">
                          : {b3.lokasi || '-'}
                        </span>
                      </div>
                      <div className="grid grid-cols-12 gap-2">
                        <span className="col-span-3">Nama B3/Limbah B3</span>
                        <span className="col-span-9 border-b border-slate-400 font-medium">
                          : {b3.namaB3Limbah || '-'}
                        </span>
                      </div>
                      <div className="grid grid-cols-12 gap-2 items-center">
                        <span className="col-span-3">Jenis B3/Limbah B3</span>
                        <div className="col-span-9 flex items-center gap-12">
                          <span>:</span>
                          {B3_MATERIAL_OPTIONS.map((mat) => (
                            <span key={mat} className="inline-flex items-center gap-1.5">
                              {squareCheck(b3.jenisB3.includes(mat))}
                              <span className={b3.jenisB3.includes(mat) ? 'font-semibold' : ''}>
                                {mat}
                              </span>
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-12 gap-2 items-start">
                        <span className="col-span-3">Jenis Kejadian</span>
                        <div className="col-span-9 flex items-start gap-2">
                          <span>:</span>
                          <div className="grid grid-cols-2 gap-x-10 gap-y-1.5 flex-1">
                            {B3_EVENT_KIND_OPTIONS.map((kind) => (
                              <span key={kind} className="inline-flex items-center gap-1.5">
                                {squareCheck(b3.jenisKejadian.includes(kind))}
                                <span
                                  className={b3.jenisKejadian.includes(kind) ? 'font-semibold' : ''}
                                >
                                  {kind}
                                  {kind === 'Lain-Lain' && b3.jenisKejadianLainnya
                                    ? ` (${b3.jenisKejadianLainnya})`
                                    : ''}
                                </span>
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-12 gap-2 items-center">
                        <span className="col-span-3">Apakah tumpahan mengenai seseorang</span>
                        <div className="col-span-9 flex items-center gap-12">
                          <span>:</span>
                          {(['Ya', 'Tidak'] as const).map((opt) => (
                            <span key={opt} className="inline-flex items-center gap-1.5">
                              {squareCheck(b3.mengenaiSeseorang === opt)}
                              <span className={b3.mengenaiSeseorang === opt ? 'font-semibold' : ''}>
                                {opt}
                              </span>
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-12 gap-2 items-center">
                        <span className="col-span-3">Apakah kejadian pernah terjadi sebelumnya</span>
                        <div className="col-span-9 flex items-center gap-12">
                          <span>:</span>
                          {(['Ya', 'Tidak'] as const).map((opt) => (
                            <span key={opt} className="inline-flex items-center gap-1.5">
                              {squareCheck(b3.pernahTerjadiSebelumnya === opt)}
                              <span
                                className={
                                  b3.pernahTerjadiSebelumnya === opt ? 'font-semibold' : ''
                                }
                              >
                                {opt}
                              </span>
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* KRONOLOGIS */}
                  <div>
                    <div className="px-3 py-1.5 bg-slate-200/80 font-bold text-xs tracking-wide border-b border-slate-800">
                      KRONOLOGIS
                    </div>
                    <div className="p-3 min-h-[84px] whitespace-pre-wrap text-slate-900">
                      {b3.kronologis || '-'}
                    </div>
                  </div>

                  {/* PENANGANAN KEJADIAN */}
                  <div>
                    <div className="px-3 py-1.5 bg-slate-200/80 font-bold text-xs tracking-wide border-b border-slate-800">
                      PENANGANAN KEJADIAN
                    </div>
                    <div className="p-3 min-h-[72px] whitespace-pre-wrap text-slate-900">
                      {b3.penangananKejadian || '-'}
                    </div>
                  </div>

                  {/* 3-Column Signatures */}
                  <div className="p-4 grid grid-cols-3 gap-2 sm:gap-4 text-center text-[10px] sm:text-[11px]">
                    <div className="space-y-1">
                      <p className="text-left font-mono tabular-nums">
                        <span className="hidden sm:inline">Tanggal : </span>{formatIndonesianDateShort(b3.pembuatTanggal)}
                      </p>
                      <p className="font-semibold pt-1">Pembuat Laporan,</p>
                      <div className="min-h-[56px] flex flex-col items-center justify-center gap-1">
                        <SignatureImageOrText value={b3.pembuatTtd} alt="TTD Pembuat Laporan" />
                        {onSaveSignature && incident.b3FormData && (
                          <button
                            type="button"
                            onClick={() =>
                              setSignTarget({
                                target: 'b3_pembuat',
                                title: 'TTD Digital — Pembuat Laporan',
                                signerName: b3.pembuatNama,
                                currentValue: b3.pembuatTtd,
                              })
                            }
                            className="no-print px-2 py-0.5 rounded bg-[#0054A6]/10 text-[#0054A6] text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <PenTool className="w-2.5 h-2.5" />
                            <span>TTD</span>
                          </button>
                        )}
                      </div>
                      <p className="font-semibold border-t border-slate-400 pt-1">
                        {b3.pembuatNama || '(Nama & Tanda Tangan)'}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-left font-mono tabular-nums">
                        Tanggal : {formatIndonesianDateShort(b3.atasanTanggal)}
                      </p>
                      <p className="font-semibold pt-1">Atasan Pelapor,</p>
                      <div className="min-h-[56px] flex flex-col items-center justify-center gap-1">
                        <SignatureImageOrText value={b3.atasanTtd} alt="TTD Atasan Pelapor" />
                        {onSaveSignature && incident.b3FormData && (
                          <button
                            type="button"
                            onClick={() =>
                              setSignTarget({
                                target: 'b3_atasan',
                                title: 'TTD Digital — Atasan Pelapor',
                                signerName: b3.atasanNama,
                                currentValue: b3.atasanTtd,
                              })
                            }
                            className="no-print px-2 py-0.5 rounded bg-[#0054A6]/10 text-[#0054A6] text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <PenTool className="w-2.5 h-2.5" />
                            <span>TTD</span>
                          </button>
                        )}
                      </div>
                      <p className="font-semibold border-t border-slate-400 pt-1">
                        {b3.atasanNama || '(Nama & Tanda Tangan)'}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-left font-mono tabular-nums">
                        Tanggal : {formatIndonesianDateShort(b3.penerimaTanggal)}
                      </p>
                      <p className="font-semibold pt-1">Penerima Laporan,</p>
                      <div className="min-h-[56px] flex flex-col items-center justify-center gap-1">
                        <SignatureImageOrText value={b3.penerimaTtd} alt="TTD Penerima Laporan" />
                        {canSignVerifier && incident.b3FormData && (
                          <button
                            type="button"
                            onClick={() =>
                              setSignTarget({
                                target: 'b3_penerima',
                                title: 'TTD Digital — Penerima Laporan',
                                signerName: b3.penerimaNama || user?.name,
                                currentValue: b3.penerimaTtd,
                              })
                            }
                            className="no-print px-2 py-0.5 rounded bg-[#0054A6]/10 text-[#0054A6] text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <PenTool className="w-2.5 h-2.5" />
                            <span>TTD</span>
                          </button>
                        )}
                      </div>
                      <p className="font-semibold border-t border-slate-400 pt-1">
                        {b3.penerimaNama || '(Nama & Tanda Tangan)'}
                      </p>
                    </div>
                  </div>

                  {/* Mengetahui: Kepala Unit HSE & Kepala Unit QRM (bukan PPI) */}
                  <div className="px-4 pb-4 pt-3 border-t border-slate-300 grid grid-cols-2 gap-6 text-center text-[11px]">
                    <div className="space-y-1">
                      <p className="font-semibold">Mengetahui — Kepala Unit HSE,</p>
                      <div className="min-h-[54px] flex flex-col items-center justify-center gap-1">
                        <SignatureImageOrText value={b3.kepalaUnitHseTtd} alt="TTD Kepala Unit HSE" />
                        {canSignVerifier && incident.b3FormData && (
                          <button
                            type="button"
                            onClick={() =>
                              setSignTarget({
                                target: 'b3_kepala_hse',
                                title: 'TTD Digital — Kepala Unit HSE',
                                signerName: b3.kepalaUnitHseNama || user?.name || 'Kepala Unit HSE',
                                currentValue: b3.kepalaUnitHseTtd,
                              })
                            }
                            className="no-print px-2 py-0.5 rounded bg-[#0054A6]/10 text-[#0054A6] text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <PenTool className="w-2.5 h-2.5" />
                            <span>TTD Kepala HSE</span>
                          </button>
                        )}
                      </div>
                      <p className="font-semibold border-t border-slate-400 pt-1">
                        {b3.kepalaUnitHseNama || 'Kepala Unit HSE'}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="font-semibold">Mengetahui — Kepala Unit QRM,</p>
                      <div className="min-h-[54px] flex flex-col items-center justify-center gap-1">
                        <SignatureImageOrText value={b3.kepalaUnitQrmTtd} alt="TTD Kepala Unit QRM" />
                        {canSignVerifier && incident.b3FormData && (
                          <button
                            type="button"
                            onClick={() =>
                              setSignTarget({
                                target: 'b3_kepala_qrm',
                                title: 'TTD Digital — Kepala Unit QRM',
                                signerName: b3.kepalaUnitQrmNama || user?.name || 'Kepala Unit QRM',
                                currentValue: b3.kepalaUnitQrmTtd,
                              })
                            }
                            className="no-print px-2 py-0.5 rounded bg-[#0054A6]/10 text-[#0054A6] text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <PenTool className="w-2.5 h-2.5" />
                            <span>TTD Kepala QRM</span>
                          </button>
                        )}
                      </div>
                      <p className="font-semibold border-t border-slate-400 pt-1">
                        {b3.kepalaUnitQrmNama || 'Kepala Unit QRM'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Official Footer Notes */}
                <div className="text-[10.5px] text-slate-700 space-y-0.5 pt-1">
                  <p>*Berikan tanda &quot;✓&quot; pada kotak yang tersedia</p>
                  <p>Lembar asli : disimpan oleh sub komite keselamatan pasien</p>
                  <p>Lembar copy : disimpan oleh P2K3 (Komite K3)</p>
                  <p className="font-mono pt-1 text-slate-600">
                    {b3.docCode || B3_SPILL_DOC_CODE} · Mayapada Hospital Kuningan (MHKN)
                  </p>
                </div>
              </div>
            ) : (
              /* ==================== OFFICIAL MHKN/K3/026/2024/01 PREVIEW ==================== */
              <>
                <div data-pdf-block="page-1" className="space-y-3.5">
                  <div className="flex items-center justify-between gap-4 pb-2 border-b-2 border-[#0054A6]">
                    <img
                      src={resolvedLogoUrl}
                      alt="Logo Resmi Mayapada Hospital Kuningan (MHKN)"
                      referrerPolicy="no-referrer"
                      className="h-9 w-auto object-contain shrink-0"
                    />
                    <div className="text-center flex-1">
                      <h2 className="font-display font-bold text-sm sm:text-base tracking-wide text-slate-900">
                        FORMULIR PELAPORAN KECELAKAAN KERJA
                      </h2>
                      <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
                        {incident.code} · {form.docCode || WORK_ACCIDENT_DOC_CODE}
                        {incType === 'tertusuk_jarum' ? ' · INSIDEN TERTUSUK JARUM' : ''}
                      </p>
                    </div>
                    <K3Emblem className="w-11 h-11 shrink-0" />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-[12px] leading-relaxed">
                    <div className="space-y-2.5">
                      <h3 className="font-display font-bold text-xs tracking-wide text-slate-900 pb-1 border-b border-slate-300">
                        I. DATA UMUM
                      </h3>
                      <div className="grid grid-cols-12 gap-2">
                        <span className="col-span-5 text-slate-700">1. Nama</span>
                        <span className="col-span-7 font-medium text-slate-900 border-b border-dotted border-slate-400 pb-0.5">
                          : {form.nama || '-'}
                        </span>
                      </div>
                      <div className="grid grid-cols-12 gap-2">
                        <span className="col-span-5 text-slate-700">2. Tempat &amp; Tanggal Lahir</span>
                        <span className="col-span-7 font-medium text-slate-900 border-b border-dotted border-slate-400 pb-0.5">
                          : {form.tempatTanggalLahir || '-'}
                        </span>
                      </div>
                      <div className="grid grid-cols-12 gap-2 items-center">
                        <span className="col-span-5 text-slate-700">3. Jenis Kelamin</span>
                        <div className="col-span-7 flex items-center gap-4">
                          <span className="inline-flex items-center gap-1.5">
                            {bulletMark(form.jenisKelamin === 'Laki-Laki')}
                            <span>Laki-Laki</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            {bulletMark(form.jenisKelamin === 'Perempuan')}
                            <span>Perempuan</span>
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-12 gap-2">
                        <span className="col-span-5 text-slate-700">4. Umur</span>
                        <span className="col-span-7 font-medium text-slate-900 border-b border-dotted border-slate-400 pb-0.5">
                          : {form.umur || '-'}
                        </span>
                      </div>
                      <div className="grid grid-cols-12 gap-2">
                        <span className="col-span-5 text-slate-700">5. Lama Kerja</span>
                        <span className="col-span-7 font-medium text-slate-900 border-b border-dotted border-slate-400 pb-0.5">
                          : {form.lamaKerja || '-'}
                        </span>
                      </div>
                      <div className="grid grid-cols-12 gap-2">
                        <span className="col-span-5 text-slate-700">6. Unit Kerja/Bagian</span>
                        <span className="col-span-7 font-medium text-slate-900 border-b border-dotted border-slate-400 pb-0.5">
                          : {form.unitKerjaBagian || '-'}
                        </span>
                      </div>

                      <div className="pt-1 space-y-2">
                        <p className="text-slate-700 font-medium">7. Status Korban :</p>
                        <div className="grid grid-cols-2 gap-4 pl-3">
                          <div className="space-y-1">
                            <p className="font-semibold text-slate-800">a. Karyawan tetap RS</p>
                            {KARYAWAN_TETAP_OPTIONS.map((opt) => {
                              const active =
                                form.statusKorbanGroup === 'karyawan_tetap' &&
                                form.statusKorbanDetail === opt;
                              return (
                                <div key={opt} className="flex items-start gap-1.5">
                                  {bulletMark(active)}
                                  <span
                                    className={
                                      active ? 'font-semibold text-slate-900' : 'text-slate-600'
                                    }
                                  >
                                    {opt}
                                    {opt === 'Lain-lain' && active && form.statusKorbanLainnya
                                      ? ` (${form.statusKorbanLainnya})`
                                      : ''}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                          <div className="space-y-1">
                            <p className="font-semibold text-slate-800">b. Karyawan Tidak Tetap RS</p>
                            {KARYAWAN_TIDAK_TETAP_OPTIONS.map((opt) => {
                              const active =
                                form.statusKorbanGroup === 'karyawan_tidak_tetap' &&
                                form.statusKorbanDetail === opt;
                              return (
                                <div key={opt} className="flex items-start gap-1.5">
                                  {bulletMark(active)}
                                  <span
                                    className={
                                      active ? 'font-semibold text-slate-900' : 'text-slate-600'
                                    }
                                  >
                                    {opt}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-12 gap-2 items-center pt-2 border-t border-slate-200">
                        <span className="col-span-5 text-slate-700 font-medium">Pembiayaan</span>
                        <div className="col-span-7 flex items-center gap-5">
                          <span className="inline-flex items-center gap-1.5">
                            {bulletMark(form.pembiayaan === 'Asuransi')}
                            <span>Asuransi</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            {bulletMark(form.pembiayaan === 'Umum')}
                            <span>Umum</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2.5 md:border-l md:border-slate-200 md:pl-6">
                      <h3 className="font-display font-bold text-xs tracking-wide text-slate-900 pb-1 border-b border-slate-300">
                        RINCIAN KEJADIAN KECELAKAAN
                      </h3>
                      <div className="space-y-1">
                        <p className="font-medium text-slate-800">1. a. Tanggal dan waktu lapor</p>
                        <p className="pl-5 text-slate-700 font-mono text-[11px] tabular-nums">
                          Tanggal :{' '}
                          <strong className="text-slate-900">
                            {formatIndonesianDateShort(form.tanggalLapor)}
                          </strong>
                          {'  ·  '}Jam : <strong className="text-slate-900">{form.jamLapor || '-'}</strong>
                        </p>
                        <p className="font-medium text-slate-800 pl-3">
                          b. Tanggal dan waktu kejadian
                        </p>
                        <p className="pl-5 text-slate-700 font-mono text-[11px] tabular-nums">
                          Tanggal :{' '}
                          <strong className="text-slate-900">
                            {formatIndonesianDateShort(form.tanggalKejadian)}
                          </strong>
                          {'  ·  '}Jam :{' '}
                          <strong className="text-slate-900">{form.jamKejadian || '-'}</strong>
                        </p>
                      </div>

                      <div>
                        <span className="text-slate-700 font-medium">
                          2. Lokasi kejadian kecelakaan :{' '}
                        </span>
                        <span className="font-semibold text-slate-900 border-b border-dotted border-slate-400">
                          {form.lokasiKejadian || '-'}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <p className="text-slate-700 font-medium">3. Jenis insiden/kecelakaan kerja :</p>
                        <div className="pl-4 space-y-1">
                          {INCIDENT_WORK_SCOPE_OPTIONS.map((scope) => (
                            <div key={scope} className="flex items-start gap-1.5">
                              {bulletMark(form.jenisInsidenLingkup === scope)}
                              <span
                                className={
                                  form.jenisInsidenLingkup === scope
                                    ? 'font-semibold text-slate-900'
                                    : 'text-slate-600'
                                }
                              >
                                {scope}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2 pt-1">
                        <p className="text-slate-700 font-medium">
                          4. Jenis pekerjaan yang menyebabkan terjadinya kecelakaan kerja :
                        </p>
                        <div className="pl-4 space-y-2">
                          <div>
                            <p className="font-semibold text-slate-800">I. Kecelakaan Kerja</p>
                            <p className="text-[10.5px] text-slate-500">
                              (Misalnya : Menyuntik, memasang infus, mengangkat pasien, dorong roda, dll)
                            </p>
                            <p className="mt-0.5 text-slate-900 border-b border-dotted border-slate-400 pb-0.5 min-h-[20px]">
                              {form.jenisPekerjaanKecelakaan || '-'}
                            </p>
                          </div>
                          <div>
                            <p className="font-semibold text-slate-800">II. Bahan Paparan</p>
                            <p className="text-[10.5px] text-slate-500">
                              (misalnya: darah, urin, feses, dll)
                            </p>
                            <p className="mt-0.5 text-slate-900 border-b border-dotted border-slate-400 pb-0.5 min-h-[20px]">
                              {form.bahanPaparan || '-'}
                            </p>
                          </div>
                          <div>
                            <p className="font-semibold text-slate-800">
                              III. Sumber Paparan memiliki infeksi di bawah ini
                            </p>
                            <p className="text-[10.5px] text-slate-500">
                              (misalnya: HIV, Hepatitis B, Hepatitis C, dll)
                            </p>
                            <p className="mt-0.5 text-slate-900 border-b border-dotted border-slate-400 pb-0.5 min-h-[20px]">
                              {form.sumberPaparanInfeksi || '-'}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[10.5px] font-mono text-slate-500">
                    <span>{form.docCode || WORK_ACCIDENT_DOC_CODE}</span>
                    <span>Halaman 1 / 2</span>
                  </div>
                </div>

                {/* PAGE 2 */}
                <div
                  data-pdf-block="page-2"
                  className="pt-6 border-t-2 border-dashed border-slate-300 space-y-5"
                >
                  <div className="flex items-center justify-between gap-4 pb-2 border-b border-slate-200">
                    <img
                      src={resolvedLogoUrl}
                      alt="Logo Resmi Mayapada Hospital Kuningan (MHKN)"
                      referrerPolicy="no-referrer"
                      className="h-8 w-auto object-contain shrink-0"
                    />
                    <span className="font-display font-bold text-xs tracking-wide text-slate-700">
                      FORMULIR PELAPORAN KECELAKAAN KERJA — HALAMAN 2
                    </span>
                    <K3Emblem className="w-10 h-10 shrink-0" />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-[12px] leading-relaxed">
                    <div className="space-y-3">
                      <div>
                        <p className="font-semibold text-slate-900">
                          5. Kronologis insiden/kecelakaan kerja
                        </p>
                        <p className="text-[10.5px] text-slate-500">
                          (Jelaskan bagian tubuh yang terpapar &amp; pemakaian APD)
                        </p>
                        <div className="mt-1 p-2.5 rounded-md border border-slate-300 bg-slate-50/50 text-slate-900 whitespace-pre-wrap min-h-[76px]">
                          {form.kronologis || '-'}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <p className="font-semibold text-slate-900">
                          6. Orang pertama yang melaporkan insiden
                        </p>
                        <div className="pl-3 space-y-1">
                          {FIRST_REPORTER_OPTIONS.map((opt) => (
                            <div key={opt.code} className="flex items-start gap-1.5">
                              {bulletMark(form.pelaporPertamaKategori === opt.value)}
                              <span
                                className={
                                  form.pelaporPertamaKategori === opt.value
                                    ? 'font-semibold text-slate-900'
                                    : 'text-slate-600'
                                }
                              >
                                {opt.code}. {opt.value}
                              </span>
                            </div>
                          ))}
                          {form.pelaporPertamaKeterangan && (
                            <p className="text-[11px] text-slate-700 pl-5">
                              Keterangan: <strong>{form.pelaporPertamaKeterangan}</strong>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <p className="font-semibold text-slate-900">
                          7. Akibat terjadinya insiden/kecelakaan kerja
                        </p>
                        <div className="pl-3 space-y-1.5">
                          <div>
                            <p className="font-medium text-slate-800">a. Petugas :</p>
                            <div className="flex flex-wrap gap-x-3 gap-y-1 pl-3 pt-0.5">
                              {OFFICER_IMPACT_OPTIONS.map((impact) => (
                                <span
                                  key={impact}
                                  className={`inline-flex items-center gap-1 text-[11px] ${
                                    form.akibatPetugas === impact
                                      ? 'font-bold text-[#0054A6] underline'
                                      : 'text-slate-500'
                                  }`}
                                >
                                  {bulletMark(form.akibatPetugas === impact)}
                                  <span>{impact}</span>
                                </span>
                              ))}
                            </div>
                          </div>
                          <p className="text-slate-800">
                            <span className="font-medium">
                              b. Kerusakan asset (Gedung, peralatan, sarana prasarana) :{' '}
                            </span>
                            <span className="border-b border-dotted border-slate-400">
                              {form.kerusakanAsset || '-'}
                            </span>
                          </p>
                          <p className="text-slate-800">
                            <span className="font-medium">
                              c. Kerusakan lingkungan rumah sakit :{' '}
                            </span>
                            <span className="border-b border-dotted border-slate-400">
                              {form.kerusakanLingkungan || '-'}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div>
                        <p className="font-semibold text-slate-900">
                          8. Tindakan yang dilakukan setelah insiden/kecelakaan dan hasilnya :
                        </p>
                        <p className="pl-3 mt-1 text-slate-800">
                          <span className="font-medium">a. Pertolongan pertama pada korban : </span>
                          <span className="border-b border-dotted border-slate-400">
                            {form.pertolonganPertama || '-'}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3 md:border-l md:border-slate-200 md:pl-6">
                      <div className="space-y-1.5">
                        <p className="text-slate-800">
                          <span className="font-medium">b. Tindakan dilakukan oleh : </span>
                          <span className="border-b border-dotted border-slate-400">
                            {form.tindakanOleh || '-'}
                          </span>
                        </p>
                        <p className="text-slate-800">
                          <span className="font-medium">c. Hasil Tindakan yang dilakukan : </span>
                          <span className="border-b border-dotted border-slate-400">
                            {form.hasilTindakan || '-'}
                          </span>
                        </p>
                      </div>

                      <div className="space-y-1">
                        <p className="font-semibold text-slate-900">
                          9. Apakah insiden/kecelakaan kerja yang sama sering terjadi di unit kerja lain
                        </p>
                        <div className="flex items-center gap-6 pl-3">
                          <span className="inline-flex items-center gap-1.5">
                            {bulletMark(form.seringTerjadiDiUnitLain === 'Ya')}
                            <span>a. Ya</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            {bulletMark(form.seringTerjadiDiUnitLain === 'Tidak')}
                            <span>b. Tidak</span>
                          </span>
                        </div>
                      </div>

                      <div>
                        <p className="font-semibold text-slate-900">10. Next Follow Up :</p>
                        <p className="mt-0.5 text-slate-900 border-b border-dotted border-slate-400 pb-0.5 min-h-[22px]">
                          {form.nextFollowUp || '-'}
                        </p>
                      </div>

                      {incType === 'tertusuk_jarum' && incident.bloodCheck && (
                        <div className="p-2.5 rounded-md border border-amber-300 bg-amber-50/70 text-[11px] space-y-1">
                          <p className="font-bold text-amber-900">
                            Pemantauan Pengecekan Darah (Insiden Tertusuk Jarum)
                          </p>
                          <p className="text-slate-800">
                            • Cek Darah Awal:{' '}
                            <strong>
                              {incident.bloodCheck.initialCheckDone ? 'Selesai' : 'Belum'}
                            </strong>{' '}
                            ({formatIndonesianDateShort(incident.bloodCheck.initialCheckDate)})
                            {incident.bloodCheck.initialCheckResult
                              ? ` — ${incident.bloodCheck.initialCheckResult}`
                              : ''}
                          </p>
                          <p className="text-slate-800">
                            • Cek Darah Ke-2 (+3 Bulan):{' '}
                            <strong>
                              {evaluateBloodFollowUpStatus(incident.bloodCheck).label}
                            </strong>
                            {incident.bloodCheck.followUpCheckResult
                              ? ` — ${incident.bloodCheck.followUpCheckResult}`
                              : ''}
                          </p>
                        </div>
                      )}

                      <table className="w-full border border-slate-400 border-collapse text-[11px] mt-3">
                        <tbody>
                          <tr className="border-b border-slate-400">
                            <td className="p-2 border-r border-slate-400 w-1/2">
                              <span className="font-semibold block">Pembuat laporan</span>
                              <span className="text-slate-800">
                                {form.pembuatLaporanNama || '............................'}
                              </span>
                            </td>
                            <td className="p-2 w-1/2">
                              <span className="font-semibold block">Penerima laporan</span>
                              <span className="text-slate-800">
                                {form.penerimaLaporanNama || '............................'}
                              </span>
                            </td>
                          </tr>
                          <tr className="border-b border-slate-400">
                            <td className="p-2 border-r border-slate-400 min-h-[60px] align-top">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-600 block">Tanda tangan</span>
                                {onSaveSignature && incident.formData && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSignTarget({
                                        target: 'form_pembuat',
                                        title: 'TTD Digital — Pembuat Laporan',
                                        signerName: form.pembuatLaporanNama,
                                        currentValue: form.pembuatLaporanTtd,
                                      })
                                    }
                                    className="no-print px-2 py-0.5 rounded bg-[#0054A6]/10 text-[#0054A6] text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <PenTool className="w-2.5 h-2.5" />
                                    <span>TTD</span>
                                  </button>
                                )}
                              </div>
                              <div className="mt-1.5 min-h-[44px] flex items-center justify-center">
                                <SignatureImageOrText
                                  value={form.pembuatLaporanTtd}
                                  alt="TTD Pembuat Laporan"
                                />
                              </div>
                            </td>
                            <td className="p-2 min-h-[60px] align-top">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-600 block">Tanda tangan</span>
                                {canSignVerifier && incident.formData && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSignTarget({
                                        target: 'form_penerima',
                                        title: 'TTD Digital — Penerima Laporan',
                                        signerName: form.penerimaLaporanNama || user?.name,
                                        currentValue: form.penerimaLaporanTtd,
                                      })
                                    }
                                    className="no-print px-2 py-0.5 rounded bg-[#0054A6]/10 text-[#0054A6] text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <PenTool className="w-2.5 h-2.5" />
                                    <span>TTD</span>
                                  </button>
                                )}
                              </div>
                              <div className="mt-1.5 min-h-[44px] flex items-center justify-center">
                                <SignatureImageOrText
                                  value={form.penerimaLaporanTtd}
                                  alt="TTD Penerima Laporan"
                                />
                              </div>
                            </td>
                          </tr>
                          <tr>
                            <td className="p-2 border-r border-slate-400 font-mono tabular-nums">
                              <span className="text-slate-600 font-sans">Tanggal lapor : </span>
                              <span className="text-slate-900">
                                {formatIndonesianDateShort(form.pembuatLaporanTanggal)}
                              </span>
                            </td>
                            <td className="p-2 font-mono tabular-nums">
                              <span className="text-slate-600 font-sans">Tanggal terima : </span>
                              <span className="text-slate-900">
                                {formatIndonesianDateShort(form.penerimaLaporanTanggal)}
                              </span>
                            </td>
                          </tr>
                        </tbody>
                      </table>

                      <div className="pt-4 space-y-2">
                        <p className="text-right text-[11.5px] text-slate-800">
                          {form.kotaPengesahan || 'Jakarta'},{' '}
                          {formatIndonesianDateShort(form.tanggalPengesahan)}
                        </p>
                        <div
                          className={`grid gap-2 sm:gap-4 text-center text-[10.5px] sm:text-[11.5px] ${
                            incType === 'tertusuk_jarum'
                              ? 'grid-cols-3'
                              : 'grid-cols-1 max-w-xs mx-auto w-full'
                          }`}
                        >
                          <div className="space-y-1">
                            <p className="text-slate-800">Diketahui Oleh</p>
                            <div className="min-h-[56px] flex flex-col items-center justify-center gap-1">
                              <SignatureImageOrText
                                value={form.diketahuiOlehTtd}
                                alt="TTD Unit HSE"
                              />
                              {canSignVerifier && incident.formData && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSignTarget({
                                      target: 'form_diketahui',
                                      title: 'TTD Digital — Unit HSE',
                                      signerName: form.diketahuiOlehNama || form.diketahuiOlehJabatan,
                                      currentValue: form.diketahuiOlehTtd,
                                    })
                                  }
                                  className="no-print px-2 py-0.5 rounded bg-[#0054A6]/10 text-[#0054A6] text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <PenTool className="w-2.5 h-2.5" />
                                  <span>TTD HSE</span>
                                </button>
                              )}
                              {form.diketahuiOlehNama && (
                                <span className="font-semibold text-slate-900 border-b border-slate-400 px-2 pb-0.5">
                                  {form.diketahuiOlehNama}
                                </span>
                              )}
                            </div>
                            <p className="font-bold text-slate-900">
                              {form.diketahuiOlehJabatan || 'Unit Head HSE'}
                            </p>
                          </div>

                          {/* PPI & QRM hanya untuk Pelaporan Insiden Tertusuk Jarum */}
                          {incType === 'tertusuk_jarum' && (
                            <>
                            <div className="space-y-1">
                              <p className="text-slate-800">Diketahui Oleh</p>
                              <div className="min-h-[56px] flex flex-col items-center justify-center gap-1">
                                <SignatureImageOrText
                                  value={form.ppiTtd}
                                  alt="TTD Unit PPI"
                                />
                                {canSignVerifier && incident.formData && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSignTarget({
                                        target: 'form_ppi',
                                        title: 'TTD Digital — Unit PPI',
                                        signerName: form.ppiNama || user?.name || 'Unit PPI',
                                        currentValue: form.ppiTtd,
                                      })
                                    }
                                    className="no-print px-2 py-0.5 rounded bg-[#0054A6]/10 text-[#0054A6] text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <PenTool className="w-2.5 h-2.5" />
                                    <span>TTD PPI</span>
                                  </button>
                                )}
                                {form.ppiNama && (
                                  <span className="font-semibold text-slate-900 border-b border-slate-400 px-2 pb-0.5">
                                    {form.ppiNama}
                                  </span>
                                )}
                              </div>
                              <p className="font-bold text-slate-900">Unit PPI</p>
                            </div>

                            <div className="space-y-1">
                              <p className="text-slate-800">Diketahui Oleh</p>
                              <div className="min-h-[56px] flex flex-col items-center justify-center gap-1">
                                <SignatureImageOrText
                                  value={form.qrmTtd}
                                  alt="TTD Unit QRM"
                                />
                                {canSignVerifier && incident.formData && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSignTarget({
                                        target: 'form_qrm',
                                        title: 'TTD Digital — Unit QRM',
                                        signerName: form.qrmNama || user?.name || 'Unit QRM',
                                        currentValue: form.qrmTtd,
                                      })
                                    }
                                    className="no-print px-2 py-0.5 rounded bg-[#0054A6]/10 text-[#0054A6] text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <PenTool className="w-2.5 h-2.5" />
                                    <span>TTD QRM</span>
                                  </button>
                                )}
                                {form.qrmNama && (
                                  <span className="font-semibold text-slate-900 border-b border-slate-400 px-2 pb-0.5">
                                    {form.qrmNama}
                                  </span>
                                )}
                              </div>
                              <p className="font-bold text-slate-900">Unit QRM</p>
                            </div>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[10.5px] font-mono text-slate-500">
                    <span>{form.docCode || WORK_ACCIDENT_DOC_CODE}</span>
                    <span>Halaman 2 / 2</span>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <DigitalSignatureModal
        open={signTarget !== null}
        title={signTarget?.title}
        signerName={signTarget?.signerName}
        initialValue={signTarget?.currentValue}
        onClose={() => setSignTarget(null)}
        onSave={(pngDataUrl) => {
          if (signTarget && onSaveSignature) {
            onSaveSignature(incident.id, signTarget.target, pngDataUrl).catch((err) => {
              setExportError(err instanceof Error ? err.message : 'Gagal menyimpan tanda tangan.');
            });
          }
        }}
      />
    </div>
  );
}
