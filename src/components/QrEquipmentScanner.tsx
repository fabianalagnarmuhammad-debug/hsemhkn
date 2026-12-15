import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  ArrowRight,
  Camera,
  CameraOff,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  History,
  MapPin,
  QrCode,
  Search,
} from 'lucide-react';
import {
  EQUIPMENT_CATALOG,
  resolveEquipmentFromQr,
  type EquipmentAsset,
  type QrResolutionResult,
} from '../data/equipmentCatalog';
import type { HseRecord, ModuleId } from '../types/hse';

interface QrEquipmentScannerProps {
  records: HseRecord[];
  onResolveEquipmentQr?: (rawQr: string) => boolean;
  onStartChecklist: (params: {
    moduleId: ModuleId;
    subCategory: string;
    location: string;
    title: string;
  }) => void;
  onOpenModule: (moduleId: ModuleId, recordId?: string) => void;
}

export function QrEquipmentScanner({
  records,
  onResolveEquipmentQr,
  onStartChecklist,
  onOpenModule,
}: QrEquipmentScannerProps) {
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState('');
  const [lastRawQr, setLastRawQr] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const handleDecodedQr = useCallback(
    (rawValue: string) => {
      const cleaned = rawValue.trim();
      if (!cleaned) return;
      stopCamera();
      if (onResolveEquipmentQr && onResolveEquipmentQr(cleaned)) {
        setManualInput('');
        setLastRawQr(null);
        return;
      }
      setLastRawQr(cleaned);
      setManualInput(cleaned);
    },
    [onResolveEquipmentQr, stopCamera]
  );

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Kamera tidak tersedia pada perangkat atau browser ini. Gunakan input kode QR manual atau pilih label aset di bawah.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      requestAnimationFrame(() => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        video.setAttribute('playsinline', 'true');
        video.play().catch(() => {});

        const scanLoop = () => {
          if (!streamRef.current || !videoRef.current || !canvasRef.current) return;
          const vid = videoRef.current;
          const canvas = canvasRef.current;
          if (vid.readyState === vid.HAVE_ENOUGH_DATA && vid.videoWidth > 0 && vid.videoHeight > 0) {
            canvas.width = vid.videoWidth;
            canvas.height = vid.videoHeight;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
              const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
                inversionAttempts: 'dontInvert',
              });
              if (decoded && decoded.data) {
                handleDecodedQr(decoded.data);
                return;
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanLoop);
        };

        rafRef.current = requestAnimationFrame(scanLoop);
      });
    } catch {
      stopCamera();
      setCameraError(
        'Izin kamera ditolak atau tidak ada kamera aktif. Anda tetap dapat memasukkan kode label aset secara manual di bawah.'
      );
    }
  };

  const handleManualLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualInput.trim();
    if (!cleaned) return;
    if (onResolveEquipmentQr && onResolveEquipmentQr(cleaned)) {
      setManualInput('');
      setLastRawQr(null);
      return;
    }
    setLastRawQr(cleaned);
  };

  const resolution: QrResolutionResult | null = lastRawQr
    ? resolveEquipmentFromQr(lastRawQr, records)
    : null;

  const launchAssetChecklist = (asset: EquipmentAsset) => {
    onStartChecklist({
      moduleId: asset.moduleId,
      subCategory: asset.subCategory,
      location: asset.location,
      title: `Inspeksi & Pemeliharaan ${asset.assetName} [${asset.qrCode}]`,
    });
  };

  return (
    <div className="space-y-5 max-w-3xl">
      {/* Live Camera QR Scanner Card */}
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
              <QrCode className="w-5 h-5 text-[#0054A6] dark:text-sky-400" />
              <span>Pemindai QR Label Peralatan HSE</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Arahkan kamera ke kartu gantung QR pada APAR, Hydrant, MCFA, Spill Kit, Kotak P3K, atau IPAL untuk membuka
              checklist &amp; riwayat pemeliharaan.
            </p>
          </div>

          {!cameraActive ? (
            <button
              type="button"
              onClick={startCamera}
              className="min-h-[44px] px-4 rounded-xl bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>Aktifkan Kamera QR</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="min-h-[44px] px-4 rounded-xl border border-[#8BBCE6] dark:border-sky-700 bg-[#EFF6FC] dark:bg-sky-950/40 hover:bg-[#E0EEF9] text-[#003B73] dark:text-sky-200 text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CameraOff className="w-4 h-4" />
              <span>Hentikan Kamera</span>
            </button>
          )}
        </div>

        {/* Camera Viewfinder */}
        {cameraActive && (
          <div className="relative rounded-xl overflow-hidden bg-slate-950 aspect-[4/3] max-h-[300px] w-full flex items-center justify-center">
            <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
            <canvas ref={canvasRef} className="hidden" />
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div className="w-48 h-48 border-2 border-[#00A651] rounded-2xl shadow-[0_0_0_9999px_rgba(15,23,42,0.45)]" />
            </div>
            <p className="absolute bottom-3 left-0 right-0 text-center text-xs font-medium text-white">
              Posisikan kode QR label peralatan di dalam kotak pemindai
            </p>
          </div>
        )}

        {cameraError && (
          <div className="p-3.5 rounded-xl bg-[#EFF6FC] dark:bg-sky-950/40 border border-[#B8D4EE] dark:border-sky-800 text-xs text-[#003B73] dark:text-sky-200">
            {cameraError}
          </div>
        )}

        {/* Manual QR Code / Asset ID Entry */}
        <form onSubmit={handleManualLookup} className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="Ketik atau pindai kode label (contoh: MHKN-APAR-L1-014)"
              aria-label="Kode QR label peralatan"
              className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:border-[#0054A6]"
            />
          </div>
          <button
            type="submit"
            className="min-h-[44px] px-4 rounded-xl bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Cari Label Aset
          </button>
        </form>

        {/* Quick Equipment QR Label Picker */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
            Label QR Peralatan Terdaftar (Simulasi Pindai Cepat):
          </p>
          <div className="flex flex-wrap gap-2">
            {EQUIPMENT_CATALOG.map((item) => (
              <button
                key={item.qrCode}
                type="button"
                onClick={() => handleDecodedQr(item.qrCode)}
                className={`min-h-[38px] px-3 rounded-lg border text-xs font-mono transition-colors cursor-pointer ${
                  resolution?.asset?.qrCode === item.qrCode
                    ? 'bg-[#0054A6] border-[#0054A6] text-white'
                    : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#0054A6]'
                }`}
              >
                {item.qrCode}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Resolved Equipment Card & Live Maintenance History */}
      {resolution && (
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5">
          {resolution.asset ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="space-y-1">
                  <p className="font-mono text-xs font-semibold text-[#0054A6] dark:text-sky-400 tabular-nums">
                    QR: {resolution.asset.qrCode} · {resolution.asset.category}
                  </p>
                  <h4 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                    {resolution.asset.assetName}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{resolution.asset.location}</span>
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">{resolution.asset.specs}</p>
                </div>

                <div className="sm:text-right shrink-0">
                  <p
                    className={`text-xs font-semibold ${
                      resolution.asset.lastStatus === 'Laik Operasi'
                        ? 'text-[#008742] dark:text-emerald-400'
                        : resolution.asset.lastStatus === 'Perlu Refill / Servis'
                          ? 'text-[#0054A6] dark:text-sky-400'
                          : 'text-[#0054A6] dark:text-sky-400'
                    }`}
                  >
                    {resolution.asset.lastStatus}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                    Jadwal Berikutnya: {resolution.asset.nextInspectionDate}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => launchAssetChecklist(resolution.asset!)}
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  <span>Isi Checklist Pemeliharaan</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenModule(resolution.asset!.moduleId)}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Buka Modul Terkait</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div>
                <h5 className="font-display font-semibold text-sm text-slate-900 dark:text-white flex items-center gap-1.5 mb-3">
                  <History className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                  <span>Riwayat Pemeliharaan &amp; Inspeksi ({resolution.maintenanceHistory.length})</span>
                </h5>

                {resolution.maintenanceHistory.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
                    Belum ada riwayat inspeksi tercatat untuk peralatan ini.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                    {resolution.maintenanceHistory.map((rec) => (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => onOpenModule(rec.moduleId, rec.id)}
                        className="w-full text-left p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                              {rec.code}
                            </span>
                            <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                              {rec.date}
                            </span>
                          </div>
                          <p className="text-xs font-medium text-slate-900 dark:text-slate-100 mt-1">
                            {rec.reportTitle || rec.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            PIC: {rec.pic}
                            {rec.notes ? ` · ${rec.notes}` : ''}
                          </p>
                        </div>

                        <span
                          className={`text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1 ${
                            rec.status === 'Sesuai' || rec.status === 'Selesai'
                              ? 'text-[#008742] dark:text-emerald-400'
                              : rec.status === 'Terlambat' || rec.status === 'Perlu Tindak Lanjut'
                                ? 'text-[#0054A6] dark:text-sky-400'
                                : 'text-[#0054A6] dark:text-sky-400'
                          }`}
                        >
                          {rec.status === 'Sesuai' || rec.status === 'Selesai' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <Clock className="w-3.5 h-3.5" />
                          )}
                          <span>{rec.status}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : resolution.matched && resolution.maintenanceHistory.length > 0 ? (
            <div className="space-y-3">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Ditemukan Dokumen HSE untuk Kode <span className="font-mono">{resolution.normalizedCode}</span>
              </p>
              {resolution.maintenanceHistory.map((rec) => (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => onOpenModule(rec.moduleId, rec.id)}
                  className="w-full text-left p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#0054A6] transition-colors cursor-pointer"
                >
                  <p className="font-mono text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                    {rec.code} · {rec.date} · {rec.status}
                  </p>
                  <p className="text-sm font-medium text-slate-900 dark:text-white mt-0.5">
                    {rec.reportTitle || rec.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{rec.location}</p>
                </button>
              ))}
            </div>
          ) : (
            <div className="text-center py-6 space-y-1.5">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Kode QR <span className="font-mono text-[#0054A6] dark:text-sky-400">{resolution.normalizedCode}</span>{' '}
                tidak ditemukan
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pastikan label peralatan terdaftar pada inventaris HSE Mayapada Hospital Kuningan (MHKN) atau pilih label dari
                daftar di atas.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
