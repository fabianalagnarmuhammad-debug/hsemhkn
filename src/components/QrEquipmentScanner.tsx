import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  ArrowRight,
  Camera,
  CameraOff,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  History,
  ImageUp,
  MapPin,
  QrCode,
  Search,
} from 'lucide-react';
import {
  resolveEquipmentFromQr,
  type EquipmentAsset,
  type QrResolutionResult,
} from '../data/equipmentCatalog';
import type {
  AparUnit,
  EyeWashUnit,
  HseRecord,
  HydrantUnit,
  KotakK3Unit,
  KotakP3kUnit,
  ModuleId,
} from '../types/hse';
import { getAparBarcodeValue } from '../utils/aparBarcode';
import { getEyeWashBarcodeValue } from '../utils/eyeWashBarcode';
import { getHydrantBarcodeValue } from '../utils/hydrantBarcode';
import { getKotakK3BarcodeValue } from '../utils/kotakK3Barcode';
import { getKotakP3kBarcodeValue } from '../utils/kotakP3kBarcode';
import { getSpillKitBarcodeValue } from '../utils/spillKitBarcode';

interface QrEquipmentScannerProps {
  records: HseRecord[];
  aparUnits?: AparUnit[];
  hydrantUnits?: HydrantUnit[];
  kotakK3Units?: KotakK3Unit[];
  kotakP3kUnits?: KotakP3kUnit[];
  eyeWashUnits?: EyeWashUnit[];
  spillKitRecords?: HseRecord[];
  onResolveEquipmentQr?: (rawQr: string) => boolean;
  onResolvedApar?: (unit: AparUnit) => void;
  onResolvedHydrant?: (unit: HydrantUnit) => void;
  onResolvedKotakK3?: (unit: KotakK3Unit) => void;
  onResolvedKotakP3k?: (unit: KotakP3kUnit) => void;
  onResolvedEyeWash?: (unit: EyeWashUnit) => void;
  onResolvedSpillKit?: (record: HseRecord) => void;
  onStartChecklist: (params: {
    moduleId: ModuleId;
    subCategory: string;
    location: string;
    title: string;
  }) => void;
  onOpenModule: (moduleId: ModuleId, recordId?: string) => void;
}

interface NativeBarcodeDetectorLike {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
}

interface QuickInventorySuggestion {
  kind: 'APAR' | 'HYDRANT' | 'KOTAK EMERGENCY' | 'KOTAK P3K' | 'EYE WASH' | 'BODY WASHER' | 'SPILL KIT';
  id: string;
  nomor: string;
  subtitle: string;
  code: string;
  triggerOpen: () => void;
}

export function QrEquipmentScanner({
  records,
  aparUnits = [],
  hydrantUnits = [],
  kotakK3Units = [],
  kotakP3kUnits = [],
  eyeWashUnits = [],
  spillKitRecords = [],
  onResolveEquipmentQr,
  onResolvedApar,
  onResolvedHydrant,
  onResolvedKotakK3,
  onResolvedKotakP3k,
  onResolvedEyeWash,
  onResolvedSpillKit,
  onStartChecklist,
  onOpenModule,
}: QrEquipmentScannerProps) {
  const [scanMode, setScanMode] = useState<'camera' | 'upload'>('camera');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [scanningImage, setScanningImage] = useState(false);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState('');
  const [lastRawQr, setLastRawQr] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
    (rawValue: string): boolean => {
      const cleaned = rawValue.trim();
      if (!cleaned) return false;
      stopCamera();
      setLookupError(null);
      if (onResolveEquipmentQr && onResolveEquipmentQr(cleaned)) {
        setManualInput('');
        setLastRawQr(null);
        return true;
      }
      setLastRawQr(cleaned);
      setManualInput(cleaned);
      return false;
    },
    [onResolveEquipmentQr, stopCamera]
  );

  const startCamera = async () => {
    setCameraError(null);
    setLookupError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Kamera tidak tersedia pada browser ini. Silakan gunakan tab "Unggah Foto Barcode" atau cari kode inventaris di bawah.'
      );
      return;
    }

    let nativeDetector: NativeBarcodeDetectorLike | null = null;
    const winWithDetector = window as Window & {
      BarcodeDetector?: new (options?: { formats?: string[] }) => NativeBarcodeDetectorLike;
    };
    if (typeof window !== 'undefined' && typeof winWithDetector.BarcodeDetector === 'function') {
      try {
        nativeDetector = new winWithDetector.BarcodeDetector({
          formats: ['code_128', 'code_39', 'ean_13', 'ean_8', 'qr_code', 'codabar'],
        });
      } catch {
        nativeDetector = null;
      }
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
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

        let busy = false;
        const scanLoop = async () => {
          if (!streamRef.current || !videoRef.current || !canvasRef.current) return;
          const vid = videoRef.current;
          const canvas = canvasRef.current;
          if (!busy && vid.readyState === vid.HAVE_ENOUGH_DATA && vid.videoWidth > 0 && vid.videoHeight > 0) {
            busy = true;
            try {
              if (nativeDetector) {
                try {
                  const detected = await nativeDetector.detect(vid);
                  const found = detected.find((d) => d.rawValue && d.rawValue.trim());
                  if (found?.rawValue) {
                    handleDecodedQr(found.rawValue);
                    return;
                  }
                } catch {
                  // fall back to jsQR
                }
              }

              canvas.width = vid.videoWidth;
              canvas.height = vid.videoHeight;
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
                  inversionAttempts: 'attemptBoth',
                });
                if (decoded && decoded.data) {
                  handleDecodedQr(decoded.data);
                  return;
                }
              }
            } finally {
              busy = false;
            }
          }
          rafRef.current = requestAnimationFrame(scanLoop);
        };

        rafRef.current = requestAnimationFrame(scanLoop);
      });
    } catch {
      stopCamera();
      setCameraError(
        'Izin kamera ditolak atau tidak ada kamera aktif. Gunakan tombol "Unggah Foto Barcode" atau cari kode inventaris di bawah.'
      );
    }
  };

  const decodeBarcodeFromImageFile = useCallback(
    async (file: File) => {
      setScanningImage(true);
      setCameraError(null);
      setLookupError(null);
      stopCamera();

      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject());
          reader.onerror = () => reject(new Error('Gagal membaca berkas foto.'));
          reader.readAsDataURL(file);
        });
        setUploadedPreviewUrl(dataUrl);

        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Berkas gambar tidak dapat dimuat.'));
          el.src = dataUrl;
        });

        // 1. Try native BarcodeDetector first when supported
        const winWithDetector = window as Window & {
          BarcodeDetector?: new (options?: { formats?: string[] }) => NativeBarcodeDetectorLike;
        };
        if (typeof window !== 'undefined' && typeof winWithDetector.BarcodeDetector === 'function') {
          try {
            const detector = new winWithDetector.BarcodeDetector({
              formats: ['qr_code', 'code_128', 'code_39', 'ean_13', 'ean_8', 'codabar'],
            });
            const detected = await detector.detect(img);
            const found = detected.find((d) => d.rawValue && d.rawValue.trim());
            if (found?.rawValue) {
              handleDecodedQr(found.rawValue);
              return;
            }
          } catch {
            // fall through to jsQR multi-pass
          }
        }

        // 2. Multi-pass jsQR scan (full resolution, scaled down, and centered crop)
        const off = document.createElement('canvas');
        const ctx = off.getContext('2d', { willReadFrequently: true });
        if (!ctx) throw new Error('Kanvas pemindai tidak tersedia.');

        const natW = img.naturalWidth || img.width;
        const natH = img.naturalHeight || img.height;
        const tryScan = (sx: number, sy: number, sw: number, sh: number, dw: number, dh: number): string | null => {
          off.width = Math.max(1, Math.round(dw));
          off.height = Math.max(1, Math.round(dh));
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, off.width, off.height);
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, off.width, off.height);
          const imgData = ctx.getImageData(0, 0, off.width, off.height);
          const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
            inversionAttempts: 'attemptBoth',
          });
          return decoded?.data ? decoded.data.trim() : null;
        };

        const passes: Array<[number, number, number, number, number, number]> = [];
        const maxDim = Math.max(natW, natH);
        const s1 = maxDim > 1600 ? 1600 / maxDim : 1;
        passes.push([0, 0, natW, natH, natW * s1, natH * s1]);
        if (maxDim > 900) {
          const s2 = 900 / maxDim;
          passes.push([0, 0, natW, natH, natW * s2, natH * s2]);
        }
        // Center crop pass for full-room photos
        const cw = natW * 0.72;
        const ch = natH * 0.72;
        passes.push([(natW - cw) / 2, (natH - ch) / 2, cw, ch, Math.min(1000, cw), Math.min(1000, ch)]);

        for (const [sx, sy, sw, sh, dw, dh] of passes) {
          const found = tryScan(sx, sy, sw, sh, dw, dh);
          if (found) {
            handleDecodedQr(found);
            return;
          }
        }

        setLookupError(
          'QR/Barcode pada foto belum terbaca. Pastikan foto stiker barcode jelas, terang, tidak buram, atau cari kode inventaris secara manual di bawah.'
        );
      } catch (err) {
        setLookupError(err instanceof Error ? err.message : 'Gagal memindai foto barcode.');
      } finally {
        setScanningImage(false);
      }
    },
    [handleDecodedQr, stopCamera]
  );

  const handleUploadBarcodeImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await decodeBarcodeFromImageFile(file);
  };

  const quickSuggestions = useMemo<QuickInventorySuggestion[]>(() => {
    const q = manualInput.trim().toLowerCase();

    const openViaDirectOrFallback = (code: string, direct?: () => void) => {
      stopCamera();
      setLookupError(null);
      setManualInput('');
      setLastRawQr(null);
      if (direct) {
        direct();
        return;
      }
      onResolveEquipmentQr?.(code);
    };

    const aparMatches: QuickInventorySuggestion[] = (
      !q
        ? aparUnits.slice(0, 3)
        : aparUnits.filter(
            (u) =>
              u.nomor.toLowerCase().includes(q) ||
              u.posisi.toLowerCase().includes(q) ||
              u.lantai.toLowerCase().includes(q) ||
              getAparBarcodeValue(u).toLowerCase().includes(q)
          )
    ).map((u) => {
      const code = getAparBarcodeValue(u);
      return {
        kind: 'APAR',
        id: `apar-${u.id}`,
        nomor: u.nomor,
        subtitle: `${u.posisi} · ${u.lantai}`,
        code,
        triggerOpen: () =>
          openViaDirectOrFallback(code, onResolvedApar ? () => onResolvedApar(u) : undefined),
      };
    });

    const hydrantMatches: QuickInventorySuggestion[] = (
      !q
        ? hydrantUnits.slice(0, 2)
        : hydrantUnits.filter(
            (u) =>
              u.nomor.toLowerCase().includes(q) ||
              u.lokasi.toLowerCase().includes(q) ||
              u.lantai.toLowerCase().includes(q) ||
              getHydrantBarcodeValue(u).toLowerCase().includes(q)
          )
    ).map((u) => {
      const code = getHydrantBarcodeValue(u);
      return {
        kind: 'HYDRANT',
        id: `hyd-${u.id}`,
        nomor: u.nomor,
        subtitle: `${u.lokasi} · ${u.lantai}`,
        code,
        triggerOpen: () =>
          openViaDirectOrFallback(code, onResolvedHydrant ? () => onResolvedHydrant(u) : undefined),
      };
    });

    const spillKitMatches: QuickInventorySuggestion[] = (
      !q
        ? spillKitRecords.slice(0, 2)
        : spillKitRecords.filter((rec) => {
            const code = getSpillKitBarcodeValue(rec);
            const name = rec.inventoryData?.itemName || rec.title;
            return (
              code.toLowerCase().includes(q) ||
              rec.code.toLowerCase().includes(q) ||
              name.toLowerCase().includes(q) ||
              rec.location.toLowerCase().includes(q)
            );
          })
    ).map((rec) => {
      const code = getSpillKitBarcodeValue(rec);
      return {
        kind: 'SPILL KIT',
        id: `spk-${rec.id}`,
        nomor: rec.inventoryData?.assetCode || rec.code,
        subtitle: `${rec.inventoryData?.itemName || rec.title} · ${rec.location}`,
        code,
        triggerOpen: () =>
          openViaDirectOrFallback(code, onResolvedSpillKit ? () => onResolvedSpillKit(rec) : undefined),
      };
    });

    const kotakK3Matches: QuickInventorySuggestion[] = (
      !q
        ? kotakK3Units.slice(0, 2)
        : kotakK3Units.filter(
            (u) =>
              ('kotak emergency box k3'.includes(q) || 'kotak darurat'.includes(q)) ||
              u.lantai.toLowerCase().includes(q) ||
              u.posisi.toLowerCase().includes(q) ||
              u.nomor.toLowerCase().includes(q) ||
              u.nomor.toLowerCase().replace(/^kk3-/, 'k3 ').includes(q) ||
              getKotakK3BarcodeValue(u).toLowerCase().includes(q)
          )
    ).map((u) => {
      const code = getKotakK3BarcodeValue(u);
      return {
        kind: 'KOTAK EMERGENCY',
        id: `kk3-${u.id}`,
        nomor: u.nomor,
        subtitle: `${u.posisi} · ${u.lantai}`,
        code,
        triggerOpen: () =>
          openViaDirectOrFallback(code, onResolvedKotakK3 ? () => onResolvedKotakK3(u) : undefined),
      };
    });

    const kotakP3kMatches: QuickInventorySuggestion[] = (
      !q
        ? kotakP3kUnits.slice(0, 2)
        : kotakP3kUnits.filter(
            (u) =>
              u.nomor.toLowerCase().includes(q) ||
              u.lokasi.toLowerCase().includes(q) ||
              u.lantai.toLowerCase().includes(q) ||
              getKotakP3kBarcodeValue(u).toLowerCase().includes(q)
          )
    ).map((u) => {
      const code = getKotakP3kBarcodeValue(u);
      return {
        kind: 'KOTAK P3K',
        id: `p3k-${u.id}`,
        nomor: u.nomor,
        subtitle: `${u.lokasi} · ${u.lantai}`,
        code,
        triggerOpen: () =>
          openViaDirectOrFallback(code, onResolvedKotakP3k ? () => onResolvedKotakP3k(u) : undefined),
      };
    });

    const eyeWashMatches: QuickInventorySuggestion[] = (
      !q
        ? eyeWashUnits.slice(0, 2)
        : eyeWashUnits.filter(
            (u) =>
              u.nomor.toLowerCase().includes(q) ||
              u.equipmentType.toLowerCase().includes(q) ||
              u.unitArea.toLowerCase().includes(q) ||
              u.lantai.toLowerCase().includes(q) ||
              getEyeWashBarcodeValue(u).toLowerCase().includes(q)
          )
    ).map((u) => {
      const code = getEyeWashBarcodeValue(u);
      return {
        kind: u.equipmentType === 'Body Washer' ? 'BODY WASHER' : 'EYE WASH',
        id: `ew-${u.id}`,
        nomor: u.nomor,
        subtitle: `${u.unitArea} · ${u.lantai}`,
        code,
        triggerOpen: () =>
          openViaDirectOrFallback(code, onResolvedEyeWash ? () => onResolvedEyeWash(u) : undefined),
      };
    });

    return [
      ...kotakP3kMatches,
      ...eyeWashMatches,
      ...kotakK3Matches,
      ...spillKitMatches,
      ...hydrantMatches,
      ...aparMatches,
    ].slice(0, q ? 16 : 10);
  }, [
    aparUnits,
    hydrantUnits,
    kotakK3Units,
    kotakP3kUnits,
    eyeWashUnits,
    spillKitRecords,
    manualInput,
    onResolveEquipmentQr,
    onResolvedApar,
    onResolvedHydrant,
    onResolvedKotakK3,
    onResolvedKotakP3k,
    onResolvedEyeWash,
    onResolvedSpillKit,
    stopCamera,
  ]);

  const handleManualLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualInput.trim();
    if (!cleaned) return;
    if (handleDecodedQr(cleaned)) {
      return;
    }
    // If exact barcode match did not resolve, directly open top matching inventory item
    if (quickSuggestions.length > 0) {
      quickSuggestions[0].triggerOpen();
    }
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
      {/* Unified Mobile Camera + Photo Upload QR Scanner Card */}
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div>
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <QrCode className="w-5 h-5 text-[#0054A6] dark:text-sky-400" />
            <span>Pemindai Barcode QR Peralatan HSE</span>
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            Scan langsung lewat kamera HP, unggah foto stiker barcode dari galeri, atau cari kode inventaris APAR,
            Hydrant, Kotak Emergency, P3K, Eye Wash &amp; Spill Kit.
          </p>
        </div>

        {/* Mode Switcher: Scan Kamera vs Upload Foto Barcode */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              setScanMode('camera');
              setLookupError(null);
            }}
            className={`min-h-[42px] px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              scanMode === 'camera'
                ? 'bg-[#0054A6] text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800'
            }`}
          >
            <Camera className="w-4 h-4 shrink-0" />
            <span>Scan Kamera</span>
          </button>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              setScanMode('upload');
              setLookupError(null);
            }}
            className={`min-h-[42px] px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              scanMode === 'upload'
                ? 'bg-[#00A651] text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800'
            }`}
          >
            <ImageUp className="w-4 h-4 shrink-0" />
            <span>Unggah Foto Barcode</span>
          </button>
        </div>

        {/* Hidden file input for mobile gallery / camera photo upload */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleUploadBarcodeImage}
          className="hidden"
        />

        {scanMode === 'camera' ? (
          <div className="space-y-3">
            {cameraActive ? (
              <div className="relative rounded-xl overflow-hidden bg-slate-950 aspect-[4/3] max-h-[300px] w-full flex items-center justify-center">
                <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
                <canvas ref={canvasRef} className="hidden" />
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                  <div className="w-48 h-48 border-2 border-[#00A651] rounded-2xl shadow-[0_0_0_9999px_rgba(15,23,42,0.45)]" />
                </div>
                <p className="absolute bottom-3 left-0 right-0 text-center text-xs font-medium text-white">
                  Posisikan stiker QR di dalam kotak pemindai
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/50 p-5 text-center space-y-2.5">
                <div className="w-11 h-11 rounded-2xl bg-[#0054A6]/12 text-[#0054A6] dark:text-sky-400 flex items-center justify-center mx-auto">
                  <Camera className="w-5 h-5" />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Aktifkan kamera belakang HP untuk memindai barcode stiker peralatan secara langsung.
                </p>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={startCamera}
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>Aktifkan Kamera QR</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="flex-1 min-h-[44px] px-4 rounded-xl border border-[#8BBCE6] dark:border-sky-700 bg-[#EFF6FC] dark:bg-sky-950/40 hover:bg-[#E0EEF9] text-[#003B73] dark:text-sky-200 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CameraOff className="w-4 h-4" />
                  <span>Hentikan Kamera</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setScanMode('upload');
                  window.setTimeout(() => fileInputRef.current?.click(), 50);
                }}
                className="min-h-[44px] px-4 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/35 text-[#008742] dark:text-emerald-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ImageUp className="w-4 h-4" />
                <span>Unggah Foto</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border-2 border-dashed border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20 p-5 text-center space-y-3">
            {uploadedPreviewUrl ? (
              <img
                src={uploadedPreviewUrl}
                alt="Pratinjau foto barcode"
                className="max-h-44 mx-auto rounded-xl border border-slate-200 dark:border-slate-700 object-contain bg-white"
              />
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-[#00A651]/15 text-[#008742] dark:text-emerald-300 flex items-center justify-center mx-auto">
                <ImageUp className="w-6 h-6" />
              </div>
            )}
            <div className="space-y-1">
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                Unggah Foto Stiker / Gambar Barcode QR
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                Pilih foto barcode dari galeri HP atau ambil foto langsung untuk membuka form ceklis otomatis.
              </p>
            </div>
            <button
              type="button"
              disabled={scanningImage}
              onClick={() => fileInputRef.current?.click()}
              className="w-full sm:w-auto min-h-[44px] px-5 rounded-xl bg-[#00A651] hover:bg-[#008742] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <ImageUp className="w-4 h-4" />
              <span>{scanningImage ? 'Membaca Barcode dari Foto...' : 'Pilih / Ambil Foto Barcode'}</span>
            </button>
          </div>
        )}

        {cameraError && (
          <div className="p-3.5 rounded-xl bg-[#EFF6FC] dark:bg-sky-950/40 border border-[#B8D4EE] dark:border-sky-800 text-xs text-[#003B73] dark:text-sky-200">
            {cameraError}
          </div>
        )}

        {lookupError && (
          <div className="p-3.5 rounded-xl bg-[#EFF6FC] dark:bg-sky-950/40 border border-[#B8D4EE] dark:border-sky-800 text-xs text-[#003B73] dark:text-sky-200">
            {lookupError}
          </div>
        )}

        {/* Inventory Code Search Below Barcode Scanner */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="mobile-scanner-inventory-search"
              className="text-xs font-bold text-slate-800 dark:text-slate-100"
            >
              Cari Ceklis Berdasarkan Kode Inventaris
            </label>
            <span className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400">
              {manualInput.trim() ? `${quickSuggestions.length} cocok` : '6 Kategori Alat'}
            </span>
          </div>

          <form onSubmit={handleManualLookup} className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="mobile-scanner-inventory-search"
                type="text"
                value={manualInput}
                onChange={(e) => {
                  setManualInput(e.target.value);
                  setLookupError(null);
                  setLastRawQr(null);
                }}
                placeholder="Ketik kode inventaris (cth: AB-01, HB-01, EW-SH-01, SPK, P3K)"
                className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:border-[#0054A6]"
              />
            </div>
            <button
              type="submit"
              className="min-h-[44px] px-4 rounded-xl bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Buka Ceklis
            </button>
          </form>

          {quickSuggestions.length > 0 ? (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {manualInput.trim()
                  ? 'Ketuk hasil kode inventaris untuk langsung membuka formulir pemeriksaan:'
                  : 'Pilih cepat kode inventaris terdaftar:'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[240px] overflow-y-auto">
                {quickSuggestions.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={u.triggerOpen}
                    className="text-left px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#0054A6] hover:bg-sky-50/50 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center justify-between gap-2 min-h-[52px]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                            u.kind === 'HYDRANT'
                              ? 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                              : u.kind === 'SPILL KIT' || u.kind === 'KOTAK P3K'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : u.kind === 'KOTAK EMERGENCY'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                  : u.kind === 'EYE WASH' || u.kind === 'BODY WASHER'
                                    ? 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300'
                                    : 'bg-sky-100 text-[#0054A6] dark:bg-sky-950/60 dark:text-sky-300'
                          }`}
                        >
                          {u.kind}
                        </span>
                        <p className="font-mono text-xs font-bold text-[#0054A6] dark:text-sky-300 truncate">
                          {u.nomor}
                        </p>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate mt-0.5">
                        {u.subtitle}
                      </p>
                    </div>
                    <CheckCircle2 className="w-4 h-4 text-[#00A651] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            manualInput.trim() && (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2 text-center">
                Kode inventaris &ldquo;{manualInput.trim()}&rdquo; tidak ditemukan pada daftar peralatan.
              </p>
            )
          )}
        </div>
      </div>

      {/* Fallback Resolved Equipment Card & Live Maintenance History (for non-inventory legacy QR codes) */}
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
                  <span>Isi Daftar Periksa Pemeliharaan</span>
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
                Pastikan label peralatan terdaftar pada inventaris HSE Mayapada Hospital Kuningan (MHKN) atau pilih dari
                daftar kode inventaris di atas.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
