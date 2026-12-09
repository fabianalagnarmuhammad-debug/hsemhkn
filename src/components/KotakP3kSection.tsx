import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  BriefcaseMedical,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Pencil,
  Plus,
  Printer,
  QrCode,
  Save,
  ScanLine,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AparMonthKey,
  KotakP3kCheckMark,
  KotakP3kUnit,
  SessionUser,
} from '../types/hse';
import {
  buildKotakP3kInspectionCardReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import {
  KOTAK_P3K_DOC_SUBTITLE,
  KOTAK_P3K_DOC_TITLE,
  KOTAK_P3K_MONTHS,
  KOTAK_P3K_TATA_CARA,
  KOTAK_P3K_TYPE_A_ITEMS,
  computeKotakP3kInspectionSummary,
  getKotakP3kBarcodeValue,
  getKotakP3kLatestMonth,
} from '../utils/kotakP3kBarcode';
import { DigitalSignatureField, SignatureImageOrText } from './DigitalSignaturePad';

export interface KotakP3kInspectionSavePayload {
  month: AparMonthKey;
  year: number;
  tanggalDiperiksa: string;
  itemChecks: Record<string, KotakP3kCheckMark>;
  itemNotes?: Record<string, string>;
  kotakTertutup: 'Ya' | 'Tidak' | '';
  pemeriksaName: string;
  signatureDataUrl?: string;
  catatan?: string;
}

interface KotakP3kSectionProps {
  user: SessionUser;
  units: KotakP3kUnit[];
  initialInspectUnitId?: string | null;
  onClearInitialInspect?: () => void;
  onCreateUnit: (payload: Partial<KotakP3kUnit>) => Promise<void>;
  onUpdateUnit: (id: string, payload: Partial<KotakP3kUnit>) => Promise<void>;
  onSaveInspection: (id: string, payload: KotakP3kInspectionSavePayload) => Promise<void>;
  onDeleteUnit: (id: string) => Promise<void>;
  onOpenScanner?: () => void;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

function getCurrentMonthKey(): AparMonthKey {
  return KOTAK_P3K_MONTHS[new Date().getMonth()] || 'Nov';
}

const P3K_MARK_CYCLE: KotakP3kCheckMark[] = ['V', 'X', ''];

function p3kMarkClass(mark?: KotakP3kCheckMark): string {
  if (mark === 'V') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700';
  }
  if (mark === 'X') {
    return 'bg-red-50 text-red-700 border-red-300 dark:bg-red-950/50 dark:text-red-300 dark:border-red-700';
  }
  return 'bg-slate-50 text-slate-400 border-slate-200 dark:bg-slate-900 dark:text-slate-500 dark:border-slate-700';
}

export function KotakP3kBarcodeLabelModal({
  unit,
  onClose,
  onOpenInspectionCard,
}: {
  unit: KotakP3kUnit | null;
  onClose: () => void;
  onOpenInspectionCard?: (unit: KotakP3kUnit) => void;
}) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [downloading, setDownloading] = useState(false);

  const barcodeValue = unit ? getKotakP3kBarcodeValue(unit) : '';

  useEffect(() => {
    if (!unit || !barcodeValue) return;
    let active = true;
    QRCode.toDataURL(barcodeValue, {
      width: 260,
      margin: 1,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [unit, barcodeValue]);

  if (!unit) return null;

  const handleDownloadPng = async () => {
    setDownloading(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 420;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 4;
      ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

      const grad = ctx.createLinearGradient(14, 14, canvas.width - 14, 14);
      grad.addColorStop(0, '#007A3D');
      grad.addColorStop(0.55, '#00A651');
      grad.addColorStop(1, '#0054A6');
      ctx.fillStyle = grad;
      ctx.fillRect(14, 14, canvas.width - 28, 92);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText('KARTU QR KOTAK P3K TYPE A — MHKN', 42, 58);
      ctx.font = '18px sans-serif';
      ctx.fillStyle = '#ECFDF5';
      ctx.fillText('Mayapada Hospital Kuningan · Ceklis Pemeriksaan 19 Item Standar', 42, 88);

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 38px monospace';
      ctx.fillText(unit.nomor, 42, 168);

      ctx.font = 'bold 21px sans-serif';
      ctx.fillStyle = '#007A3D';
      ctx.fillText(`${unit.lantai} — ${unit.lokasi}`.slice(0, 42), 42, 208);

      ctx.font = '19px sans-serif';
      ctx.fillStyle = '#334155';
      ctx.fillText(`Unit / Ruangan : ${unit.unitRuangan}`, 42, 248);
      ctx.fillText(`Tipe Standar   : Kotak P3K ${unit.tipeKotak} (19 Item)`, 42, 282);
      ctx.fillText(`Mengetahui     : Dedi Handoko (Unit Head HSE)`, 42, 316);
      ctx.fillText(`Kode QR        : ${barcodeValue}`, 42, 350);

      if (qrDataUrl) {
        await new Promise<void>((resolve) => {
          const qrImg = new Image();
          qrImg.onload = () => {
            ctx.drawImage(qrImg, 628, 126, 224, 224);
            ctx.font = 'bold 14px monospace';
            ctx.fillStyle = '#0F172A';
            ctx.textAlign = 'center';
            ctx.fillText(barcodeValue, 740, 372);
            ctx.font = '13px sans-serif';
            ctx.fillStyle = '#475569';
            ctx.fillText('Scan via Portal HSE', 740, 392);
            ctx.textAlign = 'left';
            resolve();
          };
          qrImg.onerror = () => resolve();
          qrImg.src = qrDataUrl;
        });
      }

      const link = document.createElement('a');
      link.download = `qr-kotak-p3k-${unit.nomor.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
      link.href = canvas.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Label QR Code Kotak P3K ${unit.nomor}`}
    >
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl shadow-2xl my-auto overflow-hidden">
        <div className="no-print px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <QrCode className="w-5 h-5 text-[#00A651] shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#00A651]">
                Label QR Code Kotak P3K Type A
              </p>
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white truncate">
                {unit.nomor} — {unit.lokasi}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal QR Kotak P3K"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="print-only-sheet rounded-xl border-2 border-slate-300 bg-white text-slate-900 overflow-hidden shadow-xs">
            <div className="bg-gradient-to-r from-[#007A3D] via-[#00A651] to-[#0054A6] px-4 py-2.5 flex items-center justify-between gap-2 text-white">
              <div className="flex items-center gap-2">
                <BriefcaseMedical className="w-4 h-4 shrink-0" />
                <span className="font-display font-bold text-xs tracking-wide uppercase">
                  Kotak P3K Type A · MHKN
                </span>
              </div>
              <span className="font-mono text-[11px] font-semibold">19 Item Standar</span>
            </div>

            <div className="p-4 flex items-center justify-between gap-4">
              <div className="space-y-1.5 min-w-0 flex-1">
                <p className="font-mono text-xl font-bold text-slate-900 leading-none">{unit.nomor}</p>
                <p className="text-xs font-bold text-[#007A3D] truncate">
                  {unit.lantai} — {unit.lokasi}
                </p>
                <p className="text-[11px] text-slate-600 truncate">Unit: {unit.unitRuangan}</p>
                <p className="text-[11px] text-slate-700">
                  PIC: <span className="font-semibold">{unit.pic}</span> (Unit Head HSE)
                </p>
                <p className="inline-block font-mono text-[11px] font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded px-2 py-0.5 mt-0.5">
                  {barcodeValue}
                </p>
              </div>
              {qrDataUrl && (
                <div className="shrink-0 text-center">
                  <img
                    src={qrDataUrl}
                    alt={`QR Code Kotak P3K ${unit.nomor}`}
                    className="w-28 h-28 rounded-lg border border-slate-200 p-1.5 bg-white"
                  />
                  <p className="text-[9px] font-semibold text-slate-500 mt-1">Scan via Portal HSE</p>
                </div>
              )}
            </div>
          </div>

          <div className="no-print flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            {onOpenInspectionCard ? (
              <button
                type="button"
                onClick={() => {
                  onOpenInspectionCard(unit);
                  onClose();
                }}
                className="min-h-[38px] px-3.5 rounded-lg bg-[#00A651]/12 hover:bg-[#00A651]/20 text-[#007A3D] dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ClipboardCheck className="w-4 h-4" />
                <span>Buka Ceklis P3K</span>
              </button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[38px] px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak</span>
              </button>
              <button
                type="button"
                disabled={downloading}
                onClick={handleDownloadPng}
                className="min-h-[38px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{downloading ? 'Menyiapkan...' : 'Unduh Stiker PNG'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function KotakP3kInspectionCardModal({
  unit,
  user,
  onClose,
  onSaveInspection,
  onOpenBarcodeLabel,
  onExportCard,
}: {
  unit: KotakP3kUnit | null;
  user: SessionUser;
  onClose: () => void;
  onSaveInspection: (unitId: string, payload: KotakP3kInspectionSavePayload) => Promise<void>;
  onOpenBarcodeLabel?: (unit: KotakP3kUnit) => void;
  onExportCard?: (unit: KotakP3kUnit) => void;
}) {
  const [selectedMonth, setSelectedMonth] = useState<AparMonthKey>(getCurrentMonthKey);
  const [tanggalDiperiksa, setTanggalDiperiksa] = useState(() => new Date().toISOString().slice(0, 10));
  const [itemChecks, setItemChecks] = useState<Record<string, KotakP3kCheckMark>>({});
  const [itemNotes, setItemNotes] = useState<Record<string, string>>({});
  const [kotakTertutup, setKotakTertutup] = useState<'Ya' | 'Tidak' | ''>('Ya');
  const [pemeriksaName, setPemeriksaName] = useState(user.name);
  const [signatureDataUrl, setSignatureDataUrl] = useState('');
  const [catatan, setCatatan] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!unit) return;
    const existing = unit.inspections?.[selectedMonth];
    const nextChecks: Record<string, KotakP3kCheckMark> = {};
    for (const item of KOTAK_P3K_TYPE_A_ITEMS) {
      nextChecks[item.key] = existing?.itemChecks?.[item.key] || '';
    }
    setItemChecks(nextChecks);
    setItemNotes({ ...(existing?.itemNotes || {}) });
    setTanggalDiperiksa(existing?.tanggalDiperiksa || new Date().toISOString().slice(0, 10));
    setKotakTertutup(existing?.kotakTertutup || 'Ya');
    setPemeriksaName(existing?.pemeriksaName || user.name);
    setSignatureDataUrl(existing?.signatureDataUrl || '');
    setCatatan(existing?.catatan || '');
    setNotice(null);
    setError(null);
  }, [unit, selectedMonth, user.name]);

  if (!unit) return null;

  const toggleItem = (key: string) => {
    setItemChecks((prev) => {
      const curr = prev[key] || '';
      const next = P3K_MARK_CYCLE[(P3K_MARK_CYCLE.indexOf(curr) + 1) % P3K_MARK_CYCLE.length];
      return { ...prev, [key]: next };
    });
  };

  const markAllSesuai = () => {
    const allOk: Record<string, KotakP3kCheckMark> = {};
    for (const item of KOTAK_P3K_TYPE_A_ITEMS) {
      allOk[item.key] = 'V';
    }
    setItemChecks(allOk);
    setKotakTertutup('Ya');
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await onSaveInspection(unit.id, {
        month: selectedMonth,
        year: unit.year || new Date().getFullYear(),
        tanggalDiperiksa,
        itemChecks,
        itemNotes,
        kotakTertutup,
        pemeriksaName: pemeriksaName.trim() || user.name,
        signatureDataUrl: signatureDataUrl || undefined,
        catatan: catatan.trim() || undefined,
      });
      setNotice(`Ceklis Kotak P3K bulan ${selectedMonth} tersimpan.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan ceklis Kotak P3K.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Ceklis Pemeriksaan Kotak P3K ${unit.nomor}`}
    >
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-6xl shadow-2xl my-auto max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <p className="text-[11px] font-mono font-semibold text-[#007A3D] dark:text-emerald-400">
              {unit.nomor} · {unit.lantai} · {unit.unitRuangan}
            </p>
            <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white truncate">
              {KOTAK_P3K_DOC_TITLE} — {unit.lokasi}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onOpenBarcodeLabel && (
              <button
                type="button"
                onClick={() => onOpenBarcodeLabel(unit)}
                className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <QrCode className="w-3.5 h-3.5 text-[#00A651]" />
                <span>Label QR</span>
              </button>
            )}
            {onExportCard && (
              <button
                type="button"
                onClick={() => onExportCard(unit)}
                className="min-h-[36px] px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Pratinjau &amp; Export</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Ceklis Kotak P3K"
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* Tata Cara Pemeriksaan */}
          <div className="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/70 text-xs">
            <p className="font-bold text-[#007A3D] dark:text-emerald-300 mb-1">
              Tata Cara Pemeriksaan Kotak P3K Type A:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-slate-700 dark:text-slate-300">
              {KOTAK_P3K_TATA_CARA.map((step, i) => (
                <p key={i}>
                  {i + 1}. {step}
                </p>
              ))}
            </div>
          </div>

          {/* 19-Item x 12-Month Matrix */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#007A3D] text-white">
                  <th className="py-2 px-2 text-center w-9">No</th>
                  <th className="py-2 px-3 min-w-[190px]">Deskripsi</th>
                  <th className="py-2 px-2 text-center whitespace-nowrap">Jumlah</th>
                  {KOTAK_P3K_MONTHS.map((m) => (
                    <th
                      key={m}
                      onClick={() => setSelectedMonth(m)}
                      className={`py-2 px-1.5 text-center font-mono cursor-pointer transition-colors ${
                        selectedMonth === m ? 'bg-[#0054A6] text-white' : 'hover:bg-[#00A651]'
                      }`}
                    >
                      {m}
                    </th>
                  ))}
                  <th className="py-2 px-2.5 min-w-[140px]">Keterangan ({selectedMonth})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {KOTAK_P3K_TYPE_A_ITEMS.map((item) => (
                  <tr key={item.key} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-1.5 px-2 text-center font-mono text-slate-500">{item.no}</td>
                    <td className="py-1.5 px-3 font-medium text-slate-800 dark:text-slate-100">
                      {item.deskripsi}
                    </td>
                    <td className="py-1.5 px-2 text-center font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {item.jumlah}
                    </td>
                    {KOTAK_P3K_MONTHS.map((m) => {
                      const mark =
                        m === selectedMonth
                          ? itemChecks[item.key] || ''
                          : unit.inspections?.[m]?.itemChecks?.[item.key] || '';
                      return (
                        <td
                          key={m}
                          onClick={() => {
                            if (m === selectedMonth) {
                              toggleItem(item.key);
                            } else {
                              setSelectedMonth(m);
                            }
                          }}
                          className={`py-1 px-1 text-center cursor-pointer ${
                            m === selectedMonth ? 'bg-sky-50/70 dark:bg-sky-950/30' : ''
                          }`}
                        >
                          <span
                            className={`inline-flex items-center justify-center w-6 h-6 rounded border font-bold text-[11px] ${p3kMarkClass(mark)}`}
                          >
                            {mark === 'V' ? '✓' : mark === 'X' ? 'X' : '–'}
                          </span>
                        </td>
                      );
                    })}
                    <td className="py-1 px-2">
                      <input
                        type="text"
                        value={itemNotes[item.key] || ''}
                        onChange={(e) =>
                          setItemNotes((prev) => ({ ...prev, [item.key]: e.target.value }))
                        }
                        placeholder="Exp / catatan..."
                        className="w-full h-7 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] text-slate-800 dark:text-slate-200"
                      />
                    </td>
                  </tr>
                ))}

                {/* Footer Matrix Rows matching official P3K form */}
                <tr className="bg-slate-50 dark:bg-slate-900/70">
                  <td colSpan={3} className="py-2 px-3 font-bold text-slate-800 dark:text-slate-200">
                    Tanda Tangan Pemeriksa
                  </td>
                  {KOTAK_P3K_MONTHS.map((m) => {
                    const entry = unit.inspections?.[m];
                    return (
                      <td
                        key={m}
                        onClick={() => setSelectedMonth(m)}
                        className="py-1.5 px-1 text-center cursor-pointer"
                      >
                        {entry?.signatureDataUrl ? (
                          <SignatureImageOrText
                            value={entry.signatureDataUrl}
                            alt={`TTD ${m}`}
                            className="h-6 w-auto max-w-[34px] mx-auto object-contain"
                          />
                        ) : (
                          <span className="text-[10px] font-mono text-slate-500">
                            {entry?.pemeriksaName ? entry.pemeriksaName.slice(0, 4) : '–'}
                          </span>
                        )}
                      </td>
                    );
                  })}
                  <td />
                </tr>
                <tr className="bg-slate-50/70 dark:bg-slate-900/50">
                  <td colSpan={3} className="py-2 px-3 font-semibold text-slate-700 dark:text-slate-300">
                    Tanggal diperiksa
                  </td>
                  {KOTAK_P3K_MONTHS.map((m) => (
                    <td key={m} className="py-1.5 px-1 text-center font-mono text-[10px] text-slate-600 dark:text-slate-400">
                      {unit.inspections?.[m]?.tanggalDiperiksa
                        ? unit.inspections[m]!.tanggalDiperiksa.slice(5)
                        : '–'}
                    </td>
                  ))}
                  <td />
                </tr>
                <tr className="bg-slate-50/70 dark:bg-slate-900/50">
                  <td colSpan={3} className="py-2 px-3 font-semibold text-slate-700 dark:text-slate-300">
                    Kotak Tertutup (Ya / Tidak)
                  </td>
                  {KOTAK_P3K_MONTHS.map((m) => {
                    const closed =
                      m === selectedMonth
                        ? kotakTertutup
                        : unit.inspections?.[m]?.kotakTertutup || '';
                    return (
                      <td key={m} className="py-1.5 px-1 text-center font-semibold text-[10.5px]">
                        <span
                          className={
                            closed === 'Ya'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : closed === 'Tidak'
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-slate-400'
                          }
                        >
                          {closed || '–'}
                        </span>
                      </td>
                    );
                  })}
                  <td />
                </tr>
              </tbody>
            </table>
          </div>

          {/* Monthly Inspector Form */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/50 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                  Pengisian Ceklis Bulan {selectedMonth} {unit.year || 2026}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Keterangan: ✓ = Sesuai · X = Tidak Sesuai (klik sel tabel untuk mengubah)
                </p>
              </div>
              <button
                type="button"
                onClick={markAllSesuai}
                className="min-h-[34px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Tandai Semua Sesuai (✓)</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tanggal Diperiksa
                </label>
                <input
                  type="date"
                  value={tanggalDiperiksa}
                  onChange={(e) => setTanggalDiperiksa(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Kotak Tertutup
                </label>
                <select
                  value={kotakTertutup}
                  onChange={(e) => setKotakTertutup(e.target.value as 'Ya' | 'Tidak' | '')}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="Ya">Ya (Tertutup Rapat)</option>
                  <option value="Tidak">Tidak</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Pemeriksa
                </label>
                <input
                  type="text"
                  value={pemeriksaName}
                  onChange={(e) => setPemeriksaName(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Catatan / Refill Obat
                </label>
                <input
                  type="text"
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Catatan isi ulang..."
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <DigitalSignatureField
              label={`Tanda Tangan Digital Pemeriksa (${selectedMonth})`}
              signerName={pemeriksaName || user.name}
              value={signatureDataUrl}
              onChange={setSignatureDataUrl}
              compact
            />

            {error && <p className="text-xs font-semibold text-red-700 dark:text-red-300">{error}</p>}
            {notice && <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">{notice}</p>}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-600 dark:text-slate-300">
                Mengetahui: <strong>Dedi Handoko</strong> — <strong>Unit Head HSE</strong>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="min-h-[40px] px-5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Menyimpan...' : `Simpan Ceklis ${selectedMonth}`}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function KotakP3kSection({
  user,
  units,
  initialInspectUnitId,
  onClearInitialInspect,
  onCreateUnit,
  onUpdateUnit,
  onSaveInspection,
  onDeleteUnit,
  onOpenScanner,
  onOpenPrintReport,
}: KotakP3kSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [qrUnitId, setQrUnitId] = useState<string | null>(null);
  const [inspectUnitId, setInspectUnitId] = useState<string | null>(null);
  const [formModal, setFormModal] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingUnit, setEditingUnit] = useState<KotakP3kUnit | null>(null);
  const [nomor, setNomor] = useState('');
  const [lantai, setLantai] = useState('LANTAI 1');
  const [lokasi, setLokasi] = useState('');
  const [unitRuangan, setUnitRuangan] = useState('');
  const [pic, setPic] = useState('Dedi Handoko');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!initialInspectUnitId) return;
    if (units.some((u) => u.id === initialInspectUnitId)) {
      setInspectUnitId(initialInspectUnitId);
      onClearInitialInspect?.();
    }
  }, [initialInspectUnitId, units, onClearInitialInspect]);

  const summary = useMemo(() => computeKotakP3kInspectionSummary(units), [units]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return units.filter((u) => {
      if (!q) return true;
      return `${u.nomor} ${u.lantai} ${u.lokasi} ${u.unitRuangan} ${u.pic}`.toLowerCase().includes(q);
    });
  }, [units, searchQuery]);

  const qrUnit = qrUnitId ? units.find((u) => u.id === qrUnitId) ?? null : null;
  const inspectUnit = inspectUnitId ? units.find((u) => u.id === inspectUnitId) ?? null : null;

  const openCreate = () => {
    setEditingUnit(null);
    setNomor(`P3K-A-${String(units.length + 1).padStart(2, '0')}`);
    setLantai('LANTAI 1');
    setLokasi('');
    setUnitRuangan('');
    setPic('Dedi Handoko');
    setFormError(null);
    setFormModal('create');
  };

  const openEdit = (u: KotakP3kUnit) => {
    setEditingUnit(u);
    setNomor(u.nomor);
    setLantai(u.lantai);
    setLokasi(u.lokasi);
    setUnitRuangan(u.unitRuangan);
    setPic(u.pic);
    setFormError(null);
    setFormModal('edit');
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nomor.trim() || !lokasi.trim()) {
      setFormError('Nomor Kotak P3K dan Lokasi wajib diisi.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        nomor: nomor.trim().toUpperCase(),
        lantai: lantai.trim().toUpperCase(),
        lokasi: lokasi.trim(),
        unitRuangan: unitRuangan.trim() || lokasi.trim(),
        pic: pic.trim() || 'Dedi Handoko',
      };
      if (formModal === 'edit' && editingUnit) {
        await onUpdateUnit(editingUnit.id, payload);
      } else {
        await onCreateUnit(payload);
      }
      setFormModal('closed');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan data Kotak P3K.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Kotak P3K Type A</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1.5 tabular-nums">
            {summary.total}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">19 item standar Permenakertrans</p>
        </div>
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Persentase Diinspeksi</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#00A651] dark:text-emerald-400 mt-1.5 tabular-nums">
            {summary.percentage}%
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
            {summary.inspectedCount} dari {summary.total} kotak
          </p>
        </div>
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Perlu Isi Ulang / Tindak Lanjut</p>
          <p
            className={`font-mono text-2xl sm:text-3xl font-bold mt-1.5 tabular-nums ${
              summary.issueCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-[#00A651] dark:text-emerald-400'
            }`}
          >
            {summary.issueCount}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {summary.issueCount > 0 ? 'Ada item X atau kotak terbuka' : 'Semua item lengkap'}
          </p>
        </div>
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Aksi Cepat QR Code</p>
          <div className="flex flex-wrap gap-2 mt-2">
            {onOpenScanner && (
              <button
                type="button"
                onClick={onOpenScanner}
                className="flex-1 min-h-[36px] px-3 rounded-lg bg-[#00A651] hover:bg-[#007A3D] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <ScanLine className="w-3.5 h-3.5" />
                <span>Scan QR</span>
              </button>
            )}
            <button
              type="button"
              onClick={openCreate}
              className="flex-1 min-h-[36px] px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah P3K</span>
            </button>
          </div>
        </div>
      </div>

      {/* Search & Table */}
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
              {KOTAK_P3K_DOC_TITLE}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{KOTAK_P3K_DOC_SUBTITLE}</p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode (P3K-A-01), lantai, lokasi..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[760px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4">Kode Kotak</th>
                <th className="py-2.5 px-3">Lantai &amp; Lokasi</th>
                <th className="py-2.5 px-3">Unit / Ruangan</th>
                <th className="py-2.5 px-3">Status Ceklis Terakhir</th>
                <th className="py-2.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((u) => {
                const latest = getKotakP3kLatestMonth(u);
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4">
                      <span className="font-mono font-bold px-2 py-0.5 rounded bg-[#007A3D] text-white">
                        {u.nomor}
                      </span>
                      <span className="block font-mono text-[10px] text-slate-500 mt-1">
                        {getKotakP3kBarcodeValue(u)}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-semibold text-slate-900 dark:text-white">{u.lokasi}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{u.lantai}</p>
                    </td>
                    <td className="py-3 px-3 text-slate-700 dark:text-slate-300">{u.unitRuangan}</td>
                    <td className="py-3 px-3">
                      {latest.month ? (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold ${
                            latest.hasIssue
                              ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                          }`}
                        >
                          {latest.hasIssue ? (
                            <AlertTriangle className="w-3 h-3" />
                          ) : (
                            <CheckCircle2 className="w-3 h-3" />
                          )}
                          <span>
                            {latest.month} {u.year} · {latest.hasIssue ? 'Perlu Refill' : 'Lengkap'}
                          </span>
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">Belum diinspeksi</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setInspectUnitId(u.id)}
                          className="h-8 px-2.5 rounded-lg bg-[#00A651]/12 hover:bg-[#00A651]/20 text-[#007A3D] dark:text-emerald-300 font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" />
                          <span>Kartu Ceklis</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setQrUnitId(u.id)}
                          className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#0054A6] text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <QrCode className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
                          <span>QR</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          aria-label={`Edit ${u.nomor}`}
                          className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#0054A6] text-slate-600 dark:text-slate-300 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {user.role === 'ADMIN' && (
                          <button
                            type="button"
                            onClick={() => onDeleteUnit(u.id)}
                            aria-label={`Hapus ${u.nomor}`}
                            className="h-8 w-8 rounded-lg border border-red-200 dark:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400 inline-flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Kotak P3K Modal */}
      {formModal !== 'closed' && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                {formModal === 'create' ? 'Tambah Kotak P3K Type A' : `Edit ${editingUnit?.nomor}`}
              </h3>
              <button
                type="button"
                onClick={() => setFormModal('closed')}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleFormSubmit} className="p-5 space-y-3.5 text-xs">
              {formError && (
                <p className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 font-medium">
                  {formError}
                </p>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nomor Kotak
                  </label>
                  <input
                    type="text"
                    required
                    value={nomor}
                    onChange={(e) => setNomor(e.target.value)}
                    placeholder="P3K-A-09"
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Lantai
                  </label>
                  <input
                    type="text"
                    value={lantai}
                    onChange={(e) => setLantai(e.target.value)}
                    placeholder="LANTAI 1"
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Lokasi Penempatan
                </label>
                <input
                  type="text"
                  required
                  value={lokasi}
                  onChange={(e) => setLokasi(e.target.value)}
                  placeholder="Contoh: Ruang Perawat Lantai 5"
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Unit / Ruangan
                  </label>
                  <input
                    type="text"
                    value={unitRuangan}
                    onChange={(e) => setUnitRuangan(e.target.value)}
                    placeholder="Rawat Inap"
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    PIC
                  </label>
                  <input
                    type="text"
                    value={pic}
                    onChange={(e) => setPic(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFormModal('closed')}
                  className="h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-9 px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white font-semibold cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <KotakP3kBarcodeLabelModal
        unit={qrUnit}
        onClose={() => setQrUnitId(null)}
        onOpenInspectionCard={(u) => setInspectUnitId(u.id)}
      />

      <KotakP3kInspectionCardModal
        unit={inspectUnit}
        user={user}
        onClose={() => setInspectUnitId(null)}
        onSaveInspection={onSaveInspection}
        onOpenBarcodeLabel={(u) => {
          setInspectUnitId(null);
          setQrUnitId(u.id);
        }}
        onExportCard={(u) => onOpenPrintReport(buildKotakP3kInspectionCardReport(u, user.name))}
      />
    </div>
  );
}
