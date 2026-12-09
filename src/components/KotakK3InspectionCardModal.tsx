import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Package,
  Printer,
  QrCode,
  Save,
  X,
} from 'lucide-react';
import type {
  AparMonthKey,
  KotakK3CheckMark,
  KotakK3Unit,
  SessionUser,
} from '../types/hse';
import {
  KOTAK_K3_CHECKLIST_DOC_CODE,
  KOTAK_K3_CHECKLIST_NOTES,
  KOTAK_K3_CHECKLIST_TITLE,
  KOTAK_K3_EQUIPMENT_LIST_TITLE,
  KOTAK_K3_MONTHS,
  KOTAK_K3_STANDARD_EQUIPMENT_LIST,
  type KotakK3StandardEquipmentItem,
} from '../utils/kotakK3Barcode';
import { DigitalSignatureField, SignatureImageOrText } from './DigitalSignaturePad';

export interface KotakK3InspectionSavePayload {
  month: AparMonthKey;
  year: number;
  tanggalInspeksi: string;
  itemChecks: Record<string, KotakK3CheckMark>;
  paraf: string;
  inspectorName: string;
  signatureDataUrl?: string;
  catatan?: string;
}

interface KotakK3InspectionCardModalProps {
  unit: KotakK3Unit | null;
  user: SessionUser;
  onClose: () => void;
  onSaveInspection: (unitId: string, payload: KotakK3InspectionSavePayload) => Promise<void>;
  onOpenBarcodeLabel?: (unit: KotakK3Unit) => void;
  onExportCard?: (unit: KotakK3Unit) => void;
}

function getCurrentMonthKey(): AparMonthKey {
  const idx = new Date().getMonth();
  return KOTAK_K3_MONTHS[idx] || 'Nov';
}

function EquipmentSvgIcon({ item }: { item: KotakK3StandardEquipmentItem }) {
  if (item.iconType === 'helmet') {
    const isWhite = item.colorHex.toUpperCase() === '#E2E8F0';
    return (
      <svg viewBox="0 0 48 48" className="w-10 h-10 shrink-0" aria-hidden="true">
        <path
          d="M9 29C9 19.6 15.7 13 24 13C32.3 13 39 19.6 39 29H9Z"
          fill={isWhite ? '#F8FAFC' : item.colorHex}
          stroke={isWhite ? '#64748B' : '#0F172A'}
          strokeWidth="2"
        />
        <rect
          x="21"
          y="11"
          width="6"
          height="14"
          rx="2"
          fill={isWhite ? '#E2E8F0' : item.colorHex}
          stroke={isWhite ? '#64748B' : '#0F172A'}
          strokeWidth="1.6"
        />
        <path
          d="M5 30C5 28.9 5.9 28 7 28H41C42.1 28 43 28.9 43 30C43 31.7 41.7 33 40 33H8C6.3 33 5 31.7 5 30Z"
          fill={isWhite ? '#CBD5E1' : item.colorHex}
          stroke={isWhite ? '#475569' : '#0F172A'}
          strokeWidth="1.8"
        />
      </svg>
    );
  }
  if (item.iconType === 'fire_blanket') {
    return (
      <svg viewBox="0 0 48 48" className="w-10 h-10 shrink-0" aria-hidden="true">
        <rect x="11" y="7" width="26" height="34" rx="4" fill="#DC2626" stroke="#7F1D1D" strokeWidth="2" />
        <rect x="15" y="13" width="18" height="10" rx="2" fill="#FFFFFF" />
        <text x="24" y="20.5" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#DC2626">
          FIRE
        </text>
        <path d="M18 30V38M30 30V38" stroke="#FDE68A" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (item.iconType === 'flashlight') {
    return (
      <svg viewBox="0 0 48 48" className="w-10 h-10 shrink-0" aria-hidden="true">
        <path d="M9 21H27L35 15V33L27 27H9V21Z" fill="#1E293B" stroke="#0F172A" strokeWidth="2" />
        <rect x="35" y="15" width="4" height="18" rx="1.5" fill="#FACC15" stroke="#0F172A" strokeWidth="1.5" />
        <circle cx="17" cy="24" r="2" fill="#38BDF8" />
      </svg>
    );
  }
  if (item.iconType === 'axe') {
    return (
      <svg viewBox="0 0 48 48" className="w-10 h-10 shrink-0" aria-hidden="true">
        <path d="M22 14L26 14L25 41H21L22 14Z" fill="#B45309" stroke="#451A03" strokeWidth="1.8" />
        <path
          d="M12 12C15 10 21 11 26 11L36 14L29 22L22 19C17 19 14 21 12 22V12Z"
          fill="#DC2626"
          stroke="#7F1D1D"
          strokeWidth="1.8"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" className="w-10 h-10 shrink-0" aria-hidden="true">
      <ellipse cx="24" cy="25" rx="12" ry="10" fill="#64748B" stroke="#1E293B" strokeWidth="2" />
      <circle cx="15" cy="26" r="5" fill="#E2E8F0" stroke="#334155" strokeWidth="1.8" />
      <circle cx="33" cy="26" r="5" fill="#E2E8F0" stroke="#334155" strokeWidth="1.8" />
      <path d="M13 18C16 12 32 12 35 18" fill="none" stroke="#334155" strokeWidth="2" />
    </svg>
  );
}

const MARK_CYCLE: KotakK3CheckMark[] = ['B', 'R', 'T/A', ''];

function markBadgeClass(mark?: KotakK3CheckMark): string {
  if (mark === 'B') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700';
  }
  if (mark === 'R') {
    return 'bg-red-50 text-red-700 border-red-300 dark:bg-red-950/50 dark:text-red-300 dark:border-red-700';
  }
  if (mark === 'T/A') {
    return 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700';
  }
  return 'bg-slate-50 text-slate-400 border-slate-200 dark:bg-slate-900 dark:text-slate-500 dark:border-slate-700';
}

export function KotakK3InspectionCardModal({
  unit,
  user,
  onClose,
  onSaveInspection,
  onOpenBarcodeLabel,
  onExportCard,
}: KotakK3InspectionCardModalProps) {
  const [activeTab, setActiveTab] = useState<'card' | 'equipment_list'>('card');
  const [selectedMonth, setSelectedMonth] = useState<AparMonthKey>(getCurrentMonthKey);
  const [tanggalInspeksi, setTanggalInspeksi] = useState(() => new Date().toISOString().slice(0, 10));
  const [itemChecks, setItemChecks] = useState<Record<string, KotakK3CheckMark>>({});
  const [paraf, setParaf] = useState(user.name);
  const [signatureDataUrl, setSignatureDataUrl] = useState('');
  const [catatan, setCatatan] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!unit) return;
    const existing = unit.inspections?.[selectedMonth];
    const nextChecks: Record<string, KotakK3CheckMark> = {};
    for (const item of KOTAK_K3_STANDARD_EQUIPMENT_LIST) {
      nextChecks[item.key] = existing?.itemChecks?.[item.key] || '';
    }
    setItemChecks(nextChecks);
    setTanggalInspeksi(existing?.tanggalInspeksi || new Date().toISOString().slice(0, 10));
    setParaf(existing?.paraf || user.name);
    setSignatureDataUrl(existing?.signatureDataUrl || '');
    setCatatan(existing?.catatan || '');
    setNotice(null);
    setError(null);
  }, [unit, selectedMonth, user.name]);

  if (!unit) return null;

  const handleCycleMark = (key: string) => {
    setItemChecks((prev) => {
      const curr = prev[key] || '';
      const next = MARK_CYCLE[(MARK_CYCLE.indexOf(curr) + 1) % MARK_CYCLE.length];
      return { ...prev, [key]: next };
    });
  };

  const handleMarkAllBaik = () => {
    const allB: Record<string, KotakK3CheckMark> = {};
    for (const item of KOTAK_K3_STANDARD_EQUIPMENT_LIST) {
      allB[item.key] = 'B';
    }
    setItemChecks(allB);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await onSaveInspection(unit.id, {
        month: selectedMonth,
        year: unit.year || new Date().getFullYear(),
        tanggalInspeksi,
        itemChecks,
        paraf: paraf.trim() || user.name,
        inspectorName: user.name,
        signatureDataUrl: signatureDataUrl || undefined,
        catatan: catatan.trim() || undefined,
      });
      setNotice(`Kartu pemeriksaan bulan ${selectedMonth} tersimpan.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan kartu pemeriksaan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Kartu Pemeriksaan Emergency Box ${unit.nomor}`}
    >
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-5xl shadow-2xl my-auto max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <p className="text-[11px] font-mono font-semibold text-[#0054A6] dark:text-sky-400">
              {KOTAK_K3_CHECKLIST_DOC_CODE} · {unit.nomor} · {unit.lantai}
            </p>
            <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white truncate">
              {KOTAK_K3_CHECKLIST_TITLE} — {unit.posisi}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenBarcodeLabel && (
              <button
                type="button"
                onClick={() => onOpenBarcodeLabel(unit)}
                className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <QrCode className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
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
              aria-label="Tutup Kartu Pemeriksaan Kotak K3"
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="inline-flex flex-wrap max-w-full items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('card')}
              className={`min-h-[34px] px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'card'
                  ? 'bg-white dark:bg-[#111C2E] text-[#0054A6] dark:text-sky-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>Kartu Pemeriksaan Bulanan (1–12)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('equipment_list')}
              className={`min-h-[34px] px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'equipment_list'
                  ? 'bg-white dark:bg-[#111C2E] text-[#0054A6] dark:text-sky-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>Daftar Isi Standar Box K3 (9 Item)</span>
            </button>
          </div>

          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
            PIC: {unit.pic || 'Dedi Handoko'} (Unit Head HSE) · Tahun {unit.year || 2026}
          </span>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5">
          {activeTab === 'equipment_list' ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#EFF6FC] dark:bg-sky-950/30 border border-[#B8D4EE] dark:border-sky-800/70">
                <h4 className="font-display font-bold text-sm text-[#003B73] dark:text-sky-200">
                  {KOTAK_K3_EQUIPMENT_LIST_TITLE}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  Standar kelengkapan resmi peralatan tanggap darurat yang wajib tersedia pada
                  setiap Emergency Box (Kotak K3) di Mayapada Hospital Kuningan.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {KOTAK_K3_STANDARD_EQUIPMENT_LIST.map((item) => {
                  const latestMark = itemChecks[item.key];
                  return (
                    <div
                      key={item.key}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 flex items-start gap-3"
                    >
                      <EquipmentSvgIcon item={item} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold text-[#0054A6] dark:text-sky-400">
                            #{item.no} · {item.unitLabel}
                          </span>
                          {latestMark && (
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${markBadgeClass(latestMark)}`}
                            >
                              {latestMark}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">
                          {item.posterLabel}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                          {item.roleNote}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <>
              {/* Metadata Bar matching MHKN/K3/030/2025-00 */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Nomor</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">{unit.nomor}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Lokasi</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {unit.lantai} · {unit.posisi}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">PIC</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {unit.pic || 'Dedi Handoko'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Klasifikasi</span>
                  <span className="font-semibold text-[#0054A6] dark:text-sky-400">{unit.jenisBox}</span>
                </div>
              </div>

              {/* 12-Month Official Overview Matrix */}
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#003B73] text-white">
                      <th className="py-2 px-3 font-semibold min-w-[165px]">ITEM CHECK</th>
                      <th className="py-2 px-2 text-center font-semibold whitespace-nowrap">JUMLAH</th>
                      {KOTAK_K3_MONTHS.map((m, idx) => (
                        <th
                          key={m}
                          onClick={() => setSelectedMonth(m)}
                          className={`py-2 px-1.5 text-center font-mono cursor-pointer transition-colors ${
                            selectedMonth === m
                              ? 'bg-[#00A651] text-white'
                              : 'hover:bg-[#0054A6]'
                          }`}
                          title={`Pilih bulan ${m} (${idx + 1})`}
                        >
                          <div>{idx + 1}</div>
                          <div className="text-[9px] font-sans opacity-80">{m}</div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {KOTAK_K3_STANDARD_EQUIPMENT_LIST.map((item) => (
                      <tr
                        key={item.key}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        <td className="py-2 px-3 font-semibold text-slate-800 dark:text-slate-100">
                          {item.cardLabel}
                        </td>
                        <td className="py-2 px-2 text-center font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {item.unitLabel}
                        </td>
                        {KOTAK_K3_MONTHS.map((m) => {
                          const mark =
                            m === selectedMonth
                              ? itemChecks[item.key] || ''
                              : unit.inspections?.[m]?.itemChecks?.[item.key] || '';
                          return (
                            <td
                              key={m}
                              onClick={() => {
                                if (m === selectedMonth) {
                                  handleCycleMark(item.key);
                                } else {
                                  setSelectedMonth(m);
                                }
                              }}
                              className={`py-1.5 px-1 text-center cursor-pointer ${
                                m === selectedMonth ? 'bg-sky-50/70 dark:bg-sky-950/30' : ''
                              }`}
                            >
                              <span
                                className={`inline-flex items-center justify-center min-w-[26px] h-6 rounded border font-mono text-[11px] font-bold ${markBadgeClass(mark)}`}
                              >
                                {mark || '–'}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                    <tr className="bg-slate-50 dark:bg-slate-900/70">
                      <td colSpan={2} className="py-2 px-3 font-bold text-slate-800 dark:text-slate-200">
                        Paraf Pemeriksa
                      </td>
                      {KOTAK_K3_MONTHS.map((m) => {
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
                                alt={`Paraf ${m}`}
                                className="h-6 w-auto max-w-[34px] mx-auto object-contain"
                              />
                            ) : (
                              <span className="font-mono text-[10px] text-slate-600 dark:text-slate-300">
                                {entry?.paraf ? entry.paraf.slice(0, 4) : '–'}
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Monthly Input Editor */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/50 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                      Input Inspeksi Bulan {selectedMonth} {unit.year || 2026}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Klik sel pada tabel di atas atau pilih status B (Baik), R (Rusak), T/A (Tidak Ada)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleMarkAllBaik}
                    className="min-h-[34px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Tandai Semua Baik (B)</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Tanggal Pemeriksaan
                    </label>
                    <input
                      type="date"
                      value={tanggalInspeksi}
                      onChange={(e) => setTanggalInspeksi(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Nama / Inisial Pemeriksa
                    </label>
                    <input
                      type="text"
                      value={paraf}
                      onChange={(e) => setParaf(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Keterangan / Temuan
                    </label>
                    <input
                      type="text"
                      value={catatan}
                      onChange={(e) => setCatatan(e.target.value)}
                      placeholder="Catatan kondisi item..."
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <DigitalSignatureField
                  label={`Tanda Tangan / Paraf Digital Pemeriksa (${selectedMonth})`}
                  signerName={paraf || user.name}
                  value={signatureDataUrl}
                  onChange={setSignatureDataUrl}
                  compact
                />

                {error && (
                  <p className="text-xs font-semibold text-red-700 dark:text-red-300">{error}</p>
                )}
                {notice && (
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    {notice}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 space-y-0.5">
                    <p className="font-semibold text-slate-700 dark:text-slate-200">
                      Keterangan: B = Baik · R = Rusak · T/A = Tidak Ada
                    </p>
                    {KOTAK_K3_CHECKLIST_NOTES.map((n, i) => (
                      <p key={i}>
                        {i + 1}. {n}
                      </p>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSave}
                    className="min-h-[40px] px-5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? 'Menyimpan...' : `Simpan Inspeksi ${selectedMonth}`}</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
