import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bug,
  CheckCircle2,
  CigaretteOff,
  Droplets,
  Flame,
  HeartPulse,
  QrCode,
  Send,
  Trash2,
} from 'lucide-react';
import { HOSPITAL_LOCATIONS } from '../data/flowchartCatalog';
import type {
  AparUnit,
  EyeWashUnit,
  HseRecord,
  HydrantUnit,
  IncidentCategory,
  KotakK3Unit,
  KotakP3kUnit,
  ModuleId,
  ReportAttachment,
  RiskLevel,
  SessionUser,
} from '../types/hse';
import { MayapadaLogo } from './MayapadaLogo';
import { QrEquipmentScanner } from './QrEquipmentScanner';

export type MobileOpsTab = 'incident' | 'qr_scan' | 'checklist';

interface MobileFieldOpsProps {
  user: SessionUser;
  customLogoUrl?: string | null;
  records: HseRecord[];
  aparUnits?: AparUnit[];
  hydrantUnits?: HydrantUnit[];
  kotakK3Units?: KotakK3Unit[];
  kotakP3kUnits?: KotakP3kUnit[];
  eyeWashUnits?: EyeWashUnit[];
  spillKitRecords?: HseRecord[];
  initialTab?: MobileOpsTab;
  onSubmitIncident: (payload: {
    reportTitle?: string;
    title: string;
    category: IncidentCategory;
    severity: RiskLevel;
    location: string;
    unitPelapor: string;
    description: string;
    immediateAction: string;
    affectedPerson: string;
    sourceChannel: 'Mobile Lapangan';
    attachment?: ReportAttachment;
    checklist: { id: string; label: string; checked: boolean }[];
  }) => Promise<void>;
  onOpenQuickChecklist: (
    moduleId: ModuleId,
    defaultSubCategory: string,
    defaultLocation?: string,
    defaultTitle?: string
  ) => void;
  onOpenModule: (moduleId: ModuleId, recordId?: string) => void;
  onResolveEquipmentQr?: (rawQr: string) => boolean;
  onResolvedApar?: (unit: AparUnit) => void;
  onResolvedHydrant?: (unit: HydrantUnit) => void;
  onResolvedKotakK3?: (unit: KotakK3Unit) => void;
  onResolvedKotakP3k?: (unit: KotakP3kUnit) => void;
  onResolvedEyeWash?: (unit: EyeWashUnit) => void;
  onResolvedSpillKit?: (record: HseRecord) => void;
}

const FIELD_CHECKLIST_SHORTCUTS: {
  title: string;
  subtitle: string;
  moduleId: ModuleId;
  subCategory: string;
  icon: 'flame' | 'p3k' | 'spill' | 'pest' | 'kdm' | 'domestik';
}[] = [
  {
    title: 'Uji APAR, Hidran & MCFA',
    subtitle: 'Proteksi Kebakaran · Daftar Periksa Lapangan',
    moduleId: 'k3_proteksi_kebakaran',
    subCategory: 'Pemeriksaan Uji Coba & Pemeliharaan',
    icon: 'flame',
  },
  {
    title: 'Daftar Periksa Kotak P3K',
    subtitle: 'Keselamatan Kerja · Isi & Kedaluwarsa',
    moduleId: 'k3_keselamatan_kerja',
    subCategory: 'Daftar Periksa Kotak P3K',
    icon: 'p3k',
  },
  {
    title: 'Pemantauan Kit Penanganan Tumpahan B3',
    subtitle: 'Inventaris Lingkungan · Segel & APD',
    moduleId: 'ling_inventaris',
    subCategory: 'Kit Penanganan Tumpahan',
    icon: 'spill',
  },
  {
    title: 'Komplain Harian Pengendalian Hama',
    subtitle: 'Lingkungan · Laporan Unit & RCA',
    moduleId: 'ling_pest_control',
    subCategory: 'Rekap Komplain Unit Harian',
    icon: 'pest',
  },
  {
    title: 'Patroli Kawasan Dilarang Merokok',
    subtitle: 'Lingkungan · Daftar Periksa Pemantauan KDM',
    moduleId: 'ling_kdm',
    subCategory: 'kdm_pemantauan',
    icon: 'kdm',
  },
  {
    title: 'Catat Sampah Domestik Harian',
    subtitle: 'Lingkungan · Timbulan & Daur Ulang',
    moduleId: 'ling_sampah_domestik',
    subCategory: 'Pencatatan Harian Sampah Domestik',
    icon: 'domestik',
  },
];

export function MobileFieldOps({
  user,
  customLogoUrl,
  records,
  aparUnits = [],
  hydrantUnits = [],
  kotakK3Units = [],
  kotakP3kUnits = [],
  eyeWashUnits = [],
  spillKitRecords = [],
  initialTab = 'incident',
  onSubmitIncident,
  onOpenQuickChecklist,
  onOpenModule,
  onResolveEquipmentQr,
  onResolvedApar,
  onResolvedHydrant,
  onResolvedKotakK3,
  onResolvedKotakP3k,
  onResolvedEyeWash,
  onResolvedSpillKit,
}: MobileFieldOpsProps) {
  const [activeTab, setActiveTab] = useState<MobileOpsTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const [reportTitle, setReportTitle] = useState('Laporan Insiden Lapangan — Mayapada Hospital Kuningan (MHKN)');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<IncidentCategory>('Kecelakaan Kerja (KAK)');
  const [severity, setSeverity] = useState<RiskLevel>('Tinggi');
  const [location, setLocation] = useState(HOSPITAL_LOCATIONS[0]);
  const [description, setDescription] = useState('');
  const [immediateAction, setImmediateAction] = useState('');
  const [affectedPerson, setAffectedPerson] = useState('');
  const [checks, setChecks] = useState([
    { id: 'f1', label: 'Pertolongan pertama / penanganan medis segera diberikan', checked: true },
    { id: 'f2', label: 'Area kejadian sudah diamankan sementara', checked: true },
    { id: 'f3', label: 'Kirim notifikasi waktu nyata ke HC, PPI, QR & Admin', checked: true },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const toggleCheck = (id: string) => {
    setChecks((prev) => prev.map((c) => (c.id === id ? { ...c, checked: !c.checked } : c)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (!title.trim() || !description.trim()) {
      setError('Mohon isi judul insiden dan kronologi singkat kejadian.');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitIncident({
        reportTitle: reportTitle.trim() || title.trim(),
        title: title.trim(),
        category,
        severity,
        location,
        unitPelapor: user.department,
        description: description.trim(),
        immediateAction: immediateAction.trim() || 'Lokasi diamankan oleh staf lapangan.',
        affectedPerson: affectedPerson.trim(),
        sourceChannel: 'Mobile Lapangan',
        checklist: checks,
      });
      setTitle('');
      setDescription('');
      setImmediateAction('');
      setAffectedPerson('');
      setSuccessMsg(
        'Laporan insiden berhasil dikirim! Notifikasi waktu nyata telah diteruskan ke Human Capital, PPI, QR, dan Admin HSE.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim laporan insiden.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderShortcutIcon = (icon: (typeof FIELD_CHECKLIST_SHORTCUTS)[number]['icon']) => {
    switch (icon) {
      case 'flame':
        return <Flame className="w-5 h-5 text-[#0054A6] dark:text-sky-400" />;
      case 'p3k':
        return <HeartPulse className="w-5 h-5 text-[#0054A6] dark:text-sky-400" />;
      case 'spill':
        return <Droplets className="w-5 h-5 text-[#00A651] dark:text-emerald-400" />;
      case 'pest':
        return <Bug className="w-5 h-5 text-[#0054A6] dark:text-sky-400" />;
      case 'kdm':
        return <CigaretteOff className="w-5 h-5 text-[#0054A6] dark:text-sky-400" />;
      case 'domestik':
        return <Trash2 className="w-5 h-5 text-[#00A651] dark:text-emerald-400" />;
    }
  };

  return (
    <div className="space-y-5 pb-24 md:pb-8">
      {/* Header + Segmented Mobile Switch */}
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
        <p className="text-xs font-medium text-[#00A651] dark:text-emerald-400">
          Operasional Lapangan Mobile · Pelapor: {user.name}
        </p>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-1">
          Pelaporan Cepat &amp; Checklist Lapangan
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
          Dirancang untuk penggunaan satu tangan di ponsel saat ronde fasilitas, inspeksi unit, atau keadaan darurat.
        </p>

        <div className="mt-4 grid grid-cols-3 gap-1.5 p-1.5 neu-segment-track max-w-lg">
          <button
            type="button"
            onClick={() => setActiveTab('incident')}
            className={`min-h-[44px] px-2 rounded-[10px] text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'incident'
                ? 'neu-btn-primary text-white'
                : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Insiden</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('qr_scan')}
            className={`min-h-[44px] px-2 rounded-[10px] text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'qr_scan'
                ? 'neu-btn-emerald text-white'
                : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <QrCode className="w-4 h-4 shrink-0" />
            <span>Scan QR</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('checklist')}
            className={`min-h-[44px] px-2 rounded-[10px] text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'checklist'
                ? 'neu-btn-primary text-white'
                : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Daftar Periksa</span>
          </button>
        </div>
      </div>

      {activeTab === 'qr_scan' ? (
        <QrEquipmentScanner
          records={records}
          aparUnits={aparUnits}
          hydrantUnits={hydrantUnits}
          kotakK3Units={kotakK3Units}
          kotakP3kUnits={kotakP3kUnits}
          eyeWashUnits={eyeWashUnits}
          spillKitRecords={spillKitRecords}
          onResolveEquipmentQr={onResolveEquipmentQr}
          onResolvedApar={onResolvedApar}
          onResolvedHydrant={onResolvedHydrant}
          onResolvedKotakK3={onResolvedKotakK3}
          onResolvedKotakP3k={onResolvedKotakP3k}
          onResolvedEyeWash={onResolvedEyeWash}
          onResolvedSpillKit={onResolvedSpillKit}
          onStartChecklist={({ moduleId, subCategory, location: assetLoc, title: assetTitle }) =>
            onOpenQuickChecklist(moduleId, subCategory, assetLoc, assetTitle)
          }
          onOpenModule={onOpenModule}
        />
      ) : activeTab === 'incident' ? (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4 max-w-3xl"
        >
          {/* Official Mayapada Letterhead Banner */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-2">
            <MayapadaLogo customLogoUrl={customLogoUrl} size="sm" />
            <p className="font-display font-bold text-xs text-slate-900 dark:text-white pt-2 border-t border-slate-200 dark:border-slate-700">
              {reportTitle.trim() || title.trim() || 'Laporan Insiden Lapangan'}
            </p>
          </div>

          {successMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#00A651] dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-[#EFF6FC] dark:bg-sky-950/50 border border-[#B8D4EE] dark:border-sky-800 text-xs font-medium text-[#003B73] dark:text-sky-200">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="mob-inc-rtitle" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
              Judul Laporan Resmi (Logo Mayapada) *
            </label>
            <input
              id="mob-inc-rtitle"
              type="text"
              required
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="mob-inc-category" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Kategori Laporan
              </label>
              <select
                id="mob-inc-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as IncidentCategory)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
              >
                <option value="Kecelakaan Kerja (KAK)">Kecelakaan Kerja (KAK)</option>
                <option value="Penyakit Akibat Kerja (PAK)">Penyakit Akibat Kerja (PAK)</option>
                <option value="Near Miss">Near Miss (Nyaris Celaka)</option>
                <option value="Kondisi Tidak Aman">Kondisi Tidak Aman</option>
              </select>
            </div>

            <div>
              <label htmlFor="mob-inc-location" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Lokasi Kejadian (MHKN)
              </label>
              <select
                id="mob-inc-location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
              >
                {HOSPITAL_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">Tingkat Keparahan</p>
            <div className="grid grid-cols-4 gap-2">
              {(['Rendah', 'Sedang', 'Tinggi', 'Kritis'] as RiskLevel[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSeverity(lvl)}
                  className={`min-h-[44px] rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    severity === lvl
                      ? lvl === 'Kritis' || lvl === 'Tinggi'
                        ? 'bg-[#0054A6] border-[#0054A6] text-white'
                        : lvl === 'Sedang'
                          ? 'bg-[#0054A6] border-[#0054A6] text-white'
                          : 'bg-[#00A651] border-[#00A651] text-white'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="mob-inc-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
              Judul Singkat Insiden *
            </label>
            <input
              id="mob-inc-title"
              type="text"
              required
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (!reportTitle || reportTitle.startsWith('Laporan Insiden')) {
                  setReportTitle(`Laporan Insiden — ${e.target.value}`);
                }
              }}
              placeholder="Contoh: Tumpahan cairan kimia reagen di Lab Patologi Lantai 2"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0054A6]"
            />
          </div>

          <div>
            <label htmlFor="mob-inc-desc" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
              Kronologi Kejadian *
            </label>
            <textarea
              id="mob-inc-desc"
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Jelaskan urutan kejadian, peralatan/bahan terlibat, dan kondisi lokasi..."
              className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0054A6]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="mob-inc-action" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Tindakan Segera di Lapangan
              </label>
              <input
                id="mob-inc-action"
                type="text"
                value={immediateAction}
                onChange={(e) => setImmediateAction(e.target.value)}
                placeholder="Penanganan awal / isolasi area..."
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
              />
            </div>
            <div>
              <label htmlFor="mob-inc-person" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Korban / Staf Terdampak (Opsional)
              </label>
              <input
                id="mob-inc-person"
                type="text"
                value={affectedPerson}
                onChange={(e) => setAffectedPerson(e.target.value)}
                placeholder="Nama & unit staf terdampak"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
              />
            </div>
          </div>

          <div className="pt-1 space-y-2">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">Daftar Periksa Tanggap Cepat</p>
            {checks.map((chk) => (
              <label
                key={chk.id}
                className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 min-h-[44px] cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={chk.checked}
                  onChange={() => toggleCheck(chk.id)}
                  className="w-4 h-4 rounded accent-[#0054A6]"
                />
                <span className="text-xs text-slate-800 dark:text-slate-200">{chk.label}</span>
              </label>
            ))}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-12 rounded-[12px] neu-btn-primary disabled:opacity-60 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>{submitting ? 'Mengirim Laporan waktu nyata...' : 'Kirim Laporan Insiden Sekarang'}</span>
          </button>
        </form>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {FIELD_CHECKLIST_SHORTCUTS.map((sc) => (
            <button
              key={sc.title}
              type="button"
              onClick={() => onOpenQuickChecklist(sc.moduleId, sc.subCategory)}
              className="neu-tile p-5 text-left flex items-start gap-3.5 min-h-[88px] cursor-pointer"
            >
              <div className="w-11 h-11 rounded-[12px] neu-icon-well flex items-center justify-center shrink-0">
                {renderShortcutIcon(sc.icon)}
              </div>
              <div className="min-w-0">
                <p className="font-display font-semibold text-sm text-slate-900 dark:text-white">{sc.title}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{sc.subtitle}</p>
                <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400 mt-2">Isi Daftar Periksa →</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
