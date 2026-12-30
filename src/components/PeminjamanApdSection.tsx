import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  FileDown,
  HardHat,
  Megaphone,
  PackageCheck,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { ApdInventoryItem, HseRecord, PeminjamanApdPayload, SessionUser } from '../types/hse';
import { formatApdJumlah } from '../data/apdInventorySeed';
import { K3Emblem } from './K3Emblem';
import type { PrintableReportData } from '../utils/exportHelpers';
import {
  PEMINJAMAN_APD_SUBCATEGORY,
  PEMINJAMAN_FLOW_STEPS,
  PEMINJAMAN_TOA_SUBCATEGORY,
  buildPeminjamanReport,
  isApdDiLuarInventaris,
  isPeminjamanOverdue,
  jenisApdLabel,
  isPeminjamanRecord,
  peminjamanStageLabel,
} from '../utils/peminjamanApd';
import { loadExportRecipients } from '../utils/exportSignature';
import { PengisiSignerField } from './PengisiSignerField';
import {
  initialPengisiSigner,
  normalizePengisiSigner,
  validatePengisiSigner,
} from '../utils/pengisiSigner';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';

export interface PeminjamanApdHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface Props {
  user: SessionUser;
  records: HseRecord[];
  /** Item Data Inventaris APD untuk pilihan dropdown Jenis APD. */
  apdInventoryItems?: ApdInventoryItem[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateRecord: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

const DRAFT_KEY = 'mhkn_hse_peminjaman_apd_draft_v1';

function todayIso(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
}

function emptyForm(kind: 'APD' | 'TOA', user: SessionUser): PeminjamanApdPayload {
  const pengisi = initialPengisiSigner(user);
  return {
    kind,
    teknisi: '',
    unit: pengisi.unit,
    peminjam: pengisi.name,
    jenisApd: '',
    jamPakai: '',
    jamSelesai: '',
    tanggal: todayIso(),
    tanggalPengembalian: todayIso(),
    jamPengembalian: '',
    pekerjaan: '',
    keterangan: '',
    stage: 'diajukan',
  };
}

export const PeminjamanApdSection = forwardRef<PeminjamanApdHandle, Props>(
  function PeminjamanApdSection({ user, records, apdInventoryItems = [], onCreateRecord, onUpdateRecord, onDeleteRecord, onOpenPrintReport }, ref) {
    const [kind, setKind] = useState<'APD' | 'TOA'>('APD');
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<HseRecord | null>(null);
    const [form, setForm] = useState<PeminjamanApdPayload>(() => emptyForm('APD', user));
    const [formError, setFormError] = useState('');
    // Jenis APD manual: diketik sendiri karena belum tercatat di
    // inventaris (ditandai di luar inventaris, stok tidak berubah).
    const [jenisApdManual, setJenisApdManual] = useState(false);
    const [saving, setSaving] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
    const [emailNote, setEmailNote] = useState('');
    const notifiedRef = useRef<Set<string>>(new Set());
    const all = useMemo(
      () => records.filter(isPeminjamanRecord).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      [records]
    );
    const ym = useYearMonthFilter(all, (r) => r.peminjamanApdData?.tanggal || r.date);
    const list = ym.filtered.filter((r) => r.peminjamanApdData?.kind === kind);
    const overdue = all.filter((r) => r.peminjamanApdData && isPeminjamanOverdue(r.peminjamanApdData));
    const overdueKey = overdue.map((r) => r.id).join(',');
    const recipientsWithEmail = loadExportRecipients().filter((r) => r.email?.trim());

    // Notifikasi email keterlambatan: sekali per pengajuan, ke penerima
    // verifikator yang sudah punya email. Bila belum ada alamat, status
    // jujur ditampilkan di web dan tidak ada email yang dikirim.
    useEffect(() => {
      if (overdue.length === 0) return;
      if (recipientsWithEmail.length === 0) {
        setEmailNote('Email keterlambatan belum terkirim: daftar penerima verifikator belum ada yang memiliki alamat email. Isi email penerima di Kontrol Pengguna agar Unit HSE ternotifikasi lewat email.');
        return;
      }
      for (const rec of overdue) {
        const d = rec.peminjamanApdData as PeminjamanApdPayload;
        if (d.emailNotifiedAt || notifiedRef.current.has(rec.id)) continue;
        notifiedRef.current.add(rec.id);
        void (async () => {
          let status = 'gagal';
          for (const recipient of recipientsWithEmail) {
            try {
              const res = await fetch('/api/notify-verifier', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  kind: 'peminjaman-terlambat',
                  to: recipient.email,
                  recipientName: recipient.name,
                  title: `Peminjaman ${d.kind} terlambat dikembalikan — ${rec.code}`,
                  message: `${d.peminjam} meminjam ${d.kind === 'APD' ? d.jenisApd || 'APD' : 'TOA'} (${rec.code}) dan belum mengembalikannya melewati waktu pengembalian ${d.tanggalPengembalian} pukul ${d.jamPengembalian} WIB. Silakan tindak lanjuti di menu Keselamatan Kerja > Peminjaman APD.`,
                }),
              });
              const data = (await res.json().catch(() => ({}))) as { status?: string };
              if (data.status === 'terkirim') status = 'terkirim';
              else if (data.status === 'belum-terkonfigurasi') status = 'belum-terkonfigurasi';
            } catch {
              /* status tetap gagal, dicatat apa adanya */
            }
          }
          try {
            await onUpdateRecord(rec.id, {
              peminjamanApdData: { ...d, emailNotifiedAt: new Date().toISOString(), emailStatus: status },
            });
          } catch {
            /* penanda email gagal disimpan; peringatan web tetap tampil */
          }
          setEmailNote(
            status === 'terkirim'
              ? 'Email keterlambatan terkirim ke penerima verifikator yang memiliki email.'
              : 'Email keterlambatan belum terkirim (layanan email belum aktif/gagal); peringatan di web tetap tampil.'
          );
        })();
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [overdueKey]);

    const openCreate = () => {
      setEditing(null);
      let initial = emptyForm(kind, user);
      try {
        const raw = window.localStorage.getItem(DRAFT_KEY);
        if (raw) {
          const draft = JSON.parse(raw) as PeminjamanApdPayload;
          if (draft && draft.kind === kind) initial = { ...initial, ...draft, stage: 'diajukan' };
        }
      } catch { /* draf rusak diabaikan */ }
      setForm(initial);
      setJenisApdManual(Boolean(initial.jenisApdDiLuarInventaris));
      setFormError('');
      setFormOpen(true);
    };

    useImperativeHandle(ref, () => ({
      openCreateModal: openCreate,
      openExportReport: () => onOpenPrintReport(buildPeminjamanReport(all, kind, user.name)),
    }));

    const patchForm = (patch: Partial<PeminjamanApdPayload>) => {
      setForm((prev) => {
        const next = { ...prev, ...patch };
        if (!editing) {
          try { window.localStorage.setItem(DRAFT_KEY, JSON.stringify(next)); } catch { /* penuh */ }
        }
        return next;
      });
    };

    const submit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!form.peminjam.trim()) return setFormError('Nama peminjam wajib diisi.');
      const pengisiError = validatePengisiSigner(
        { name: form.peminjam, unit: form.unit ?? '', signatureDataUrl: form.tandaTanganDataUrl },
        user
      );
      if (pengisiError) return setFormError(pengisiError);
      if (kind === 'APD' && !form.jenisApd?.trim()) return setFormError('Jenis APD wajib diisi.');
      if (!form.tanggalPengembalian || !form.jamPengembalian) {
        return setFormError('Tanggal dan jam pengembalian wajib diisi.');
      }
      // Jenis dari dropdown inventaris menyimpan id itemnya; ketikan
      // manual yang tidak cocok item inventaris mana pun ditandai di
      // luar inventaris (tidak mengurangi stok/status inventaris).
      const matchedItem =
        kind === 'APD'
          ? apdInventoryItems.find(
              (item) => item.jenis.trim().toLowerCase() === (form.jenisApd ?? '').trim().toLowerCase()
            )
          : undefined;
      const data: PeminjamanApdPayload = {
        ...form,
        kind,
        stage: editing?.peminjamanApdData?.stage ?? 'diajukan',
        ...(kind === 'APD'
          ? matchedItem && !jenisApdManual
            ? { apdInventoryId: matchedItem.id, jenisApd: matchedItem.jenis, jenisApdDiLuarInventaris: false }
            : matchedItem
              ? { apdInventoryId: matchedItem.id, jenisApd: matchedItem.jenis, jenisApdDiLuarInventaris: false }
              : { apdInventoryId: undefined, jenisApd: form.jenisApd?.trim(), jenisApdDiLuarInventaris: true }
          : {}),
      };
      const payload: Record<string, unknown> = {
        moduleId: 'k3_keselamatan_kerja',
        subCategory: kind === 'APD' ? PEMINJAMAN_APD_SUBCATEGORY : PEMINJAMAN_TOA_SUBCATEGORY,
        title: kind === 'APD'
          ? `Peminjaman APD ${data.jenisApd} — ${data.peminjam}`
          : `Peminjaman TOA — ${data.peminjam}`,
        location: 'Unit HSE MHKN',
        date: data.tanggal,
        dueDate: data.tanggalPengembalian,
        pic: data.peminjam,
        status: data.stage === 'dikembalikan' ? 'Selesai' : 'Perlu Tindak Lanjut',
        notes: data.pekerjaan || data.keterangan || '',
        pengisi: normalizePengisiSigner(
          { name: data.peminjam, unit: data.unit ?? '', signatureDataUrl: data.tandaTanganDataUrl },
          user
        ),
        peminjamanApdData: data,
      };
      setSaving(true);
      setFormError('');
      try {
        if (editing) await onUpdateRecord(editing.id, payload);
        else {
          await onCreateRecord(payload);
          try { window.localStorage.removeItem(DRAFT_KEY); } catch { /* abaikan */ }
        }
        setFormOpen(false);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan pengajuan peminjaman.');
      } finally {
        setSaving(false);
      }
    };

    const advance = async (rec: HseRecord, patch: Partial<PeminjamanApdPayload>) => {
      const d = rec.peminjamanApdData as PeminjamanApdPayload;
      const next = { ...d, ...patch };
      await onUpdateRecord(rec.id, {
        peminjamanApdData: next,
        status: next.stage === 'dikembalikan' ? 'Selesai' : 'Perlu Tindak Lanjut',
      });
    };

    const inputCls = 'w-full min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]';
    const labelCls = 'block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1';
    const field = (label: string, key: keyof PeminjamanApdPayload, opts: { type?: string; required?: boolean; placeholder?: string } = {}) => (
      <div>
        <label className={labelCls}>{label}{opts.required ? ' *' : ''}</label>
        <input
          type={opts.type ?? 'text'}
          value={String(form[key] ?? '')}
          placeholder={opts.placeholder}
          onChange={(e) => patchForm({ [key]: e.target.value } as Partial<PeminjamanApdPayload>)}
          className={inputCls}
        />
      </div>
    );

    return (
      <div className="space-y-4">
        {/* Alur peminjaman — style dan warna mengikuti alur pelaporan insiden */}
        <section
          aria-label="Alur Peminjaman APD dan TOA"
          className="bg-white dark:bg-[#111C2E] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-[0_12px_32px_-16px_rgba(0,84,166,0.22)]"
        >
          <div className="px-5 py-4 bg-gradient-to-r from-[#003B73] via-[#005EB8] to-[#008E62] text-white flex flex-wrap items-center gap-3">
            <K3Emblem white className="w-8 h-8 shrink-0" />
            <div className="min-w-0">
              <h3 className="font-display font-bold text-sm sm:text-base text-white leading-snug">
                Alur Peminjaman APD &amp; TOA
              </h3>
              <p className="text-xs text-sky-100/90 mt-0.5">
                4 tahapan peminjaman ke Unit HSE · Pengajuan wajib disetujui Unit HSE sebelum alat diambil
              </p>
            </div>
          </div>
          <div className="p-5 space-y-5">
            {/* Jalur tahap bernomor seperti alur pelaporan insiden */}
            <div className="hidden lg:flex items-center gap-2 px-1">
              {PEMINJAMAN_FLOW_STEPS.map((step, i) => (
                <div key={step.stage} className="flex items-center gap-2 flex-1 min-w-0 last:flex-none">
                  <div className={`flex items-center gap-2 text-xs font-bold ${step.textClasses} min-w-0`}>
                    <span className={`w-6 h-6 rounded-full ${step.iconClasses} text-white font-mono text-[11px] font-bold flex items-center justify-center shadow-sm shrink-0`}>
                      {i + 1}
                    </span>
                    <span className="whitespace-nowrap">{step.label}</span>
                  </div>
                  {i < PEMINJAMAN_FLOW_STEPS.length - 1 && (
                    <>
                      <span className={`flex-1 h-0.5 rounded-full ${step.trackClasses}`} />
                      <ArrowRight className={`w-4 h-4 shrink-0 ${PEMINJAMAN_FLOW_STEPS[i + 1].textClasses}`} />
                    </>
                  )}
                </div>
              ))}
            </div>
            {/* Kartu tahapan gradasi muda berbilah atas berwarna */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {PEMINJAMAN_FLOW_STEPS.map((step, i) => {
                const StepIcon = [ClipboardList, ClipboardCheck, PackageCheck, CheckCircle2][i];
                return (
                  <div key={step.stage} className={`min-w-0 rounded-2xl border overflow-hidden flex flex-col ${step.cardClasses}`}>
                    <div className={`h-1.5 w-full ${step.barClasses}`} />
                    <div className="p-4 flex-1 flex flex-col gap-2.5">
                      <div className="flex items-center gap-2.5">
                        <span className={`w-9 h-9 rounded-xl ${step.iconClasses} text-white shadow-sm flex items-center justify-center shrink-0`}>
                          <StepIcon className="w-4.5 h-4.5" />
                        </span>
                        <span className={`font-mono text-[11px] font-bold ${step.textClasses}`}>TAHAP {i + 1}</span>
                      </div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">{step.label}</p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">{step.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {overdue.length > 0 && (
          <div className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-3 space-y-1" role="alert">
            <p className="text-xs font-bold text-red-700 dark:text-red-300 inline-flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              {overdue.length} peminjaman terlambat dikembalikan — Unit HSE perlu menindaklanjuti.
            </p>
            {overdue.map((r) => (
              <p key={r.id} className="text-[11px] text-red-700/90 dark:text-red-300/90">
                {r.code} · {r.peminjamanApdData?.peminjam} · {r.peminjamanApdData?.kind === 'APD' ? r.peminjamanApdData?.jenisApd : 'TOA'} · batas {r.peminjamanApdData?.tanggalPengembalian} pukul {r.peminjamanApdData?.jamPengembalian} WIB
                {r.peminjamanApdData?.emailStatus ? ` · email: ${r.peminjamanApdData.emailStatus}` : ''}
              </p>
            ))}
            {emailNote && <p className="text-[11px] text-red-600/80 dark:text-red-400/80">{emailNote}</p>}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {(['APD', 'TOA'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border cursor-pointer ${
                kind === k
                  ? 'bg-amber-500 text-white border-amber-500'
                  : 'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800'
              }`}
            >
              {k === 'APD' ? <HardHat className="w-4 h-4" /> : <Megaphone className="w-4 h-4" />}
              Peminjaman {k}
              <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10">
                {all.filter((r) => r.peminjamanApdData?.kind === k).length}
              </span>
            </button>
          ))}
          <YearMonthFilter
            idPrefix="peminjaman-apd"
            year={ym.year}
            month={ym.month}
            onYearChange={ym.setYear}
            onMonthChange={ym.setMonth}
            years={ym.years}
            yearCounts={ym.yearCounts}
            totalCount={ym.totalCount}
            shownCount={list.length}
            countNoun="pengajuan"
          />
          <button
            type="button"
            onClick={() => onOpenPrintReport(buildPeminjamanReport(all, kind, user.name))}
            className="min-h-[40px] px-3.5 rounded-lg border border-[#0054A6]/30 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileDown className="w-4 h-4" /> Export Data Pemakaian {kind}
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ml-auto"
          >
            <Plus className="w-4 h-4" /> Ajukan Peminjaman {kind}
          </button>
        </div>

        {list.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 px-4 py-8 text-center">
            Belum ada pengajuan peminjaman {kind}. Petugas yang ingin meminjam mengisi form pengajuan di sini, lalu menunggu persetujuan Unit HSE.
          </p>
        ) : (
          <div className="space-y-2.5">
            {list.map((rec) => {
              const d = rec.peminjamanApdData as PeminjamanApdPayload;
              const late = isPeminjamanOverdue(d);
              const stageIndex = PEMINJAMAN_FLOW_STEPS.findIndex((s) => s.stage === d.stage);
              return (
                <div key={rec.id} className={`rounded-xl border px-4 py-3.5 space-y-2.5 ${late ? 'border-red-300 dark:border-red-800 bg-red-50/60 dark:bg-red-950/30' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C2E]'}`}>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-mono text-[11px] font-bold text-[#0054A6] dark:text-sky-300">{rec.code}</span>
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {d.kind === 'APD' ? jenisApdLabel(d) : 'TOA'} — {d.peminjam}
                    </span>
                    {isApdDiLuarInventaris(d) && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300">
                        Di luar inventaris
                      </span>
                    )}
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${late ? 'bg-red-600 text-white' : d.stage === 'dikembalikan' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : d.stage === 'ditolak' ? 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'}`}>
                      {peminjamanStageLabel(d)}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      Pakai {d.tanggal} {d.jamPakai}–{d.jamSelesai} · kembali {d.tanggalPengembalian} pukul {d.jamPengembalian} WIB
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    {d.kind === 'APD'
                      ? <>Teknisi: {d.teknisi || '-'} · Pekerjaan: {d.pekerjaan || '-'}</>
                      : <>Unit: {d.unit || '-'} · Keterangan: {d.keterangan || '-'}</>}
                    {d.approvedBy ? <> · Disetujui {d.approvedBy}</> : null}
                  </p>
                  {/* Penanda tahap alur per pengajuan */}
                  <div className="flex items-center gap-1">
                    {PEMINJAMAN_FLOW_STEPS.map((step, i) => (
                      <div key={step.stage} className="flex items-center gap-1 flex-1 min-w-0">
                        <span className={`h-2 flex-1 rounded-full ${d.stage === 'ditolak' ? 'bg-slate-300 dark:bg-slate-700' : i <= stageIndex ? `bg-gradient-to-r ${step.classes}` : 'bg-slate-200 dark:bg-slate-800'}`} />
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {d.stage === 'diajukan' && (
                      <>
                        <button type="button" onClick={() => void advance(rec, { stage: 'disetujui', approvedBy: user.name, approvedAt: new Date().toISOString() })} className="min-h-[36px] px-3 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                          <BadgeCheck className="w-3.5 h-3.5" /> Setujui (Unit HSE)
                        </button>
                        <button type="button" onClick={() => void advance(rec, { stage: 'ditolak', rejectedBy: user.name, rejectedAt: new Date().toISOString() })} className="min-h-[36px] px-3 rounded-lg border border-red-300 text-red-600 text-xs font-semibold cursor-pointer">Tolak</button>
                      </>
                    )}
                    {d.stage === 'disetujui' && (
                      <button type="button" onClick={() => void advance(rec, { stage: 'diambil', takenAt: new Date().toISOString() })} className="min-h-[36px] px-3 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                        <PackageCheck className="w-3.5 h-3.5" /> Tandai Diambil dari Unit HSE
                      </button>
                    )}
                    {d.stage === 'diambil' && (
                      <button type="button" onClick={() => void advance(rec, { stage: 'dikembalikan', returnedAt: new Date().toISOString() })} className="min-h-[36px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Tandai Sudah Dikembalikan
                      </button>
                    )}
                    {d.stage === 'diajukan' && (
                      <button type="button" onClick={() => { setEditing(rec); setForm({ ...d }); setJenisApdManual(Boolean(d.jenisApdDiLuarInventaris) || Boolean(d.jenisApd && !apdInventoryItems.some((item) => item.jenis === d.jenisApd))); setFormOpen(true); }} className="min-h-[36px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                        <Pencil className="w-3.5 h-3.5" /> Edit
                      </button>
                    )}
                    {onDeleteRecord && (
                      <button type="button" onClick={() => setDeleteTarget(rec)} className="min-h-[36px] px-3 rounded-lg border border-red-200 text-red-600 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5" /> Hapus
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {formOpen && (
          <div className="fixed inset-0 z-[60] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true" aria-label={`Form pengajuan peminjaman ${kind}`}>
            <form onSubmit={submit} className="w-full max-w-2xl bg-white dark:bg-[#111C2E] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl my-auto">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                  {editing ? 'Edit' : 'Form Pengajuan'} Peminjaman {kind}
                </h3>
                <button type="button" onClick={() => setFormOpen(false)} aria-label="Tutup form" className="p-1.5 text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
              </div>
              <div className="px-5 py-4 grid sm:grid-cols-2 gap-3">
                {kind === 'APD' ? field('Teknisi', 'teknisi') : field('Unit', 'unit')}
                {field('Peminjam', 'peminjam', { required: true })}
                {kind === 'APD' && (
                  <div>
                    <label className={labelCls}>Jenis APD *</label>
                    <select
                      value={
                        jenisApdManual
                          ? '__manual__'
                          : (apdInventoryItems.find(
                              (item) => item.id === form.apdInventoryId || item.jenis === form.jenisApd
                            )?.id ?? '')
                      }
                      onChange={(e) => {
                        if (e.target.value === '__manual__') {
                          setJenisApdManual(true);
                          patchForm({ jenisApd: '', apdInventoryId: undefined, jenisApdDiLuarInventaris: true });
                          return;
                        }
                        setJenisApdManual(false);
                        const item = apdInventoryItems.find((i) => i.id === e.target.value);
                        patchForm({
                          jenisApd: item?.jenis ?? '',
                          apdInventoryId: item?.id,
                          jenisApdDiLuarInventaris: false,
                        });
                      }}
                      className={inputCls}
                      aria-label="Jenis APD dari Data Inventaris APD"
                    >
                      <option value="">— Pilih APD dari Data Inventaris —</option>
                      {apdInventoryItems.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.jenis} · {item.posisi} · {formatApdJumlah(item)}
                        </option>
                      ))}
                      <option value="__manual__">Lainnya — ketik APD yang belum tercatat…</option>
                    </select>
                    {jenisApdManual && (
                      <input
                        type="text"
                        value={form.jenisApd ?? ''}
                        onChange={(e) =>
                          patchForm({
                            jenisApd: e.target.value,
                            apdInventoryId: undefined,
                            jenisApdDiLuarInventaris: true,
                          })
                        }
                        placeholder="Ketik nama APD yang belum tercatat di inventaris"
                        aria-label="Jenis APD manual di luar inventaris"
                        className={`${inputCls} mt-2`}
                      />
                    )}
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Pilihan mengikuti Data Inventaris APD. Alat yang sedang dipinjam tampil berstatus
                      &quot;Sedang Dipinjam&quot; pada Data Inventaris APD. APD yang diketik manual ditandai
                      &quot;di luar inventaris&quot; dan tidak mengurangi stok/status inventaris.
                    </p>
                  </div>
                )}
                {field('Tanggal', 'tanggal', { type: 'date', required: true })}
                {field('Jam Pakai', 'jamPakai', { type: 'time' })}
                {field('Jam Selesai', 'jamSelesai', { type: 'time' })}
                {field('Tanggal Pengembalian', 'tanggalPengembalian', { type: 'date', required: true })}
                {field('Jam Pengembalian', 'jamPengembalian', { type: 'time', required: true })}
                {kind === 'APD' ? field('Pekerjaan', 'pekerjaan') : field('Keterangan', 'keterangan')}
                <div className="sm:col-span-2">
                  <PengisiSignerField
                    user={user}
                    title="Penandatangan Pengisi (Peminjam)"
                    value={{
                      name: form.peminjam,
                      unit: form.unit ?? '',
                      signatureDataUrl: form.tandaTanganDataUrl,
                    }}
                    onChange={(next) =>
                      patchForm({
                        peminjam: next.name,
                        unit: next.unit,
                        tandaTanganDataUrl: next.signatureDataUrl,
                      })
                    }
                  />
                </div>
                <p className="sm:col-span-2 text-[11px] text-slate-500 dark:text-slate-400">
                  Pengajuan wajib disetujui Unit HSE terlebih dahulu. Sesudah disetujui, {kind} dapat diambil ke Unit HSE dan harus dikembalikan sesuai tanggal dan jam pengembalian di atas.
                </p>
                {formError && <p className="sm:col-span-2 text-xs font-medium text-red-600" role="alert">{formError}</p>}
              </div>
              <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button type="button" onClick={() => setFormOpen(false)} className="min-h-[40px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer">Batal</button>
                <button type="submit" disabled={saving} className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer disabled:opacity-60">
                  {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Kirim Pengajuan'}
                </button>
              </div>
            </form>
          </div>
        )}

        <ConfirmDeleteModal
          open={Boolean(deleteTarget)}
          itemName={deleteTarget?.title ?? ''}
          itemDetail={deleteTarget?.code}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => {
            if (deleteTarget && onDeleteRecord) void onDeleteRecord(deleteTarget.id);
            setDeleteTarget(null);
          }}
        />
      </div>
    );
  }
);
