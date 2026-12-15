import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Barcode,
  Camera,
  CameraOff,
  CheckCircle2,
  ImageUp,
  Search,
  X,
} from 'lucide-react';
import type {
  AparUnit,
  EyeWashUnit,
  HseRecord,
  HydrantUnit,
  KotakK3Unit,
  KotakP3kUnit,
} from '../types/hse';
import { getAparBarcodeValue, resolveAparFromBarcode } from '../utils/aparBarcode';
import { getEyeWashBarcodeValue, resolveEyeWashFromBarcode } from '../utils/eyeWashBarcode';
import { getHydrantBarcodeValue, resolveHydrantFromBarcode } from '../utils/hydrantBarcode';
import { getKotakK3BarcodeValue, resolveKotakK3FromBarcode } from '../utils/kotakK3Barcode';
import { getKotakP3kBarcodeValue, resolveKotakP3kFromBarcode } from '../utils/kotakP3kBarcode';
import { getSpillKitBarcodeValue, resolveSpillKitFromBarcode } from '../utils/spillKitBarcode';

interface AparBarcodeScannerModalProps {
  open: boolean;
  aparUnits: AparUnit[];
  hydrantUnits?: HydrantUnit[];
  kotakK3Units?: KotakK3Unit[];
  kotakP3kUnits?: KotakP3kUnit[];
  eyeWashUnits?: EyeWashUnit[];
  spillKitRecords?: HseRecord[];
  onClose: () => void;
  onResolvedUnit: (unit: AparUnit, scannedCode: string) => void;
  onResolvedHydrant?: (unit: HydrantUnit, scannedCode: string) => void;
  onResolvedKotakK3?: (unit: KotakK3Unit, scannedCode: string) => void;
  onResolvedKotakP3k?: (unit: KotakP3kUnit, scannedCode: string) => void;
  onResolvedEyeWash?: (unit: EyeWashUnit, scannedCode: string) => void;
  onResolvedSpillKit?: (record: HseRecord, scannedCode: string) => void;
}

interface NativeBarcodeDetectorLike {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
}

declare global {
  interface Window {
    BarcodeDetector?: new (options?: { formats?: string[] }) => NativeBarcodeDetectorLike;
  }
}

export function AparBarcodeScannerModal({
  open,
  aparUnits,
  hydrantUnits = [],
  kotakK3Units = [],
  kotakP3kUnits = [],
  eyeWashUnits = [],
  spillKitRecords = [],
  onClose,
  onResolvedUnit,
  onResolvedHydrant,
  onResolvedKotakK3,
  onResolvedKotakP3k,
  onResolvedEyeWash,
  onResolvedSpillKit,
}: AparBarcodeScannerModalProps) {
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [scanningImage, setScanningImage] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const manualInputRef = useRef<HTMLInputElement | null>(null);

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
    if (!open) {
      stopCamera();
      setLookupError(null);
      setCameraError(null);
      return;
    }
    // Autofocus input so USB/Bluetooth barcode scanners work immediately upon opening
    const timer = window.setTimeout(() => {
      manualInputRef.current?.focus();
    }, 100);
    return () => {
      window.clearTimeout(timer);
      stopCamera();
    };
  }, [open, stopCamera]);

  const handleDecodedValue = useCallback(
    (rawValue: string) => {
      const cleaned = rawValue.trim();
      if (!cleaned) return;
      setLookupError(null);

      // Explicit prefix checks first so unit codes never collide
      const looksLikeKotakK3 =
        /^MHKN-(KK3|KOTAK-?K3|EB|EMERGENCY-?BOX)/i.test(cleaned) ||
        /^K?K3[\s-]+/i.test(cleaned) ||
        /kotakk3=|emergencybox=/i.test(cleaned) ||
        /"(kotakk3|emergencybox)"\s*:/i.test(cleaned);

      if (looksLikeKotakK3 && onResolvedKotakK3 && kotakK3Units.length > 0) {
        const matched = resolveKotakK3FromBarcode(cleaned, kotakK3Units);
        if (matched) {
          stopCamera();
          setManualInput('');
          onResolvedKotakK3(matched, cleaned);
          onClose();
          return;
        }
      }

      const looksLikeKotakP3k =
        /^MHKN-P3K/i.test(cleaned) ||
        /^P3K-/i.test(cleaned) ||
        /(kotakp3k|p3k)=/i.test(cleaned) ||
        /"(kotakp3k|p3k)"\s*:/i.test(cleaned);

      if (looksLikeKotakP3k && onResolvedKotakP3k && kotakP3kUnits.length > 0) {
        const matched = resolveKotakP3kFromBarcode(cleaned, kotakP3kUnits);
        if (matched) {
          stopCamera();
          setManualInput('');
          onResolvedKotakP3k(matched, cleaned);
          onClose();
          return;
        }
      }

      const looksLikeEyeWash =
        /^MHKN-(EW|BW)/i.test(cleaned) ||
        /^(EW|BW)-/i.test(cleaned) ||
        /(eyewash|bw)=/i.test(cleaned) ||
        /"(eyewash|bw)"\s*:/i.test(cleaned);

      if (looksLikeEyeWash && onResolvedEyeWash && eyeWashUnits.length > 0) {
        const matched = resolveEyeWashFromBarcode(cleaned, eyeWashUnits);
        if (matched) {
          stopCamera();
          setManualInput('');
          onResolvedEyeWash(matched, cleaned);
          onClose();
          return;
        }
      }

      // Prefer Spill Kit match explicitly when code starts with MHKN-SPK or has ?spillkit=
      const looksLikeSpillKit =
        /^MHKN-(SPK|SPILLKIT|SPILL-KIT)/i.test(cleaned) ||
        /spillkit=/i.test(cleaned) ||
        /"spillkit"\s*:/i.test(cleaned);

      if (looksLikeSpillKit && onResolvedSpillKit && spillKitRecords.length > 0) {
        const matchedSpillKit = resolveSpillKitFromBarcode(cleaned, spillKitRecords);
        if (matchedSpillKit) {
          stopCamera();
          setManualInput('');
          onResolvedSpillKit(matchedSpillKit, cleaned);
          onClose();
          return;
        }
      }

      // Prefer Hydrant match explicitly when code starts with MHKN-HYD or has ?hydrant=
      const looksLikeHydrant =
        /^MHKN-HYD/i.test(cleaned) || /hydrant=/i.test(cleaned) || /"hydrant"\s*:/i.test(cleaned);

      if (looksLikeHydrant && onResolvedHydrant && hydrantUnits.length > 0) {
        const matchedHydrant = resolveHydrantFromBarcode(cleaned, hydrantUnits);
        if (matchedHydrant) {
          stopCamera();
          setManualInput('');
          onResolvedHydrant(matchedHydrant, cleaned);
          onClose();
          return;
        }
      }

      const matchedApar = resolveAparFromBarcode(cleaned, aparUnits);
      if (matchedApar) {
        stopCamera();
        setManualInput('');
        onResolvedUnit(matchedApar, cleaned);
        onClose();
        return;
      }

      if (onResolvedHydrant && hydrantUnits.length > 0) {
        const matchedHydrant = resolveHydrantFromBarcode(cleaned, hydrantUnits);
        if (matchedHydrant) {
          stopCamera();
          setManualInput('');
          onResolvedHydrant(matchedHydrant, cleaned);
          onClose();
          return;
        }
      }

      if (onResolvedKotakK3 && kotakK3Units.length > 0) {
        const matchedK3 = resolveKotakK3FromBarcode(cleaned, kotakK3Units);
        if (matchedK3) {
          stopCamera();
          setManualInput('');
          onResolvedKotakK3(matchedK3, cleaned);
          onClose();
          return;
        }
      }

      if (onResolvedKotakP3k && kotakP3kUnits.length > 0) {
        const matchedP3k = resolveKotakP3kFromBarcode(cleaned, kotakP3kUnits);
        if (matchedP3k) {
          stopCamera();
          setManualInput('');
          onResolvedKotakP3k(matchedP3k, cleaned);
          onClose();
          return;
        }
      }

      if (onResolvedEyeWash && eyeWashUnits.length > 0) {
        const matchedEw = resolveEyeWashFromBarcode(cleaned, eyeWashUnits);
        if (matchedEw) {
          stopCamera();
          setManualInput('');
          onResolvedEyeWash(matchedEw, cleaned);
          onClose();
          return;
        }
      }

      if (onResolvedSpillKit && spillKitRecords.length > 0) {
        const matchedSpillKit = resolveSpillKitFromBarcode(cleaned, spillKitRecords);
        if (matchedSpillKit) {
          stopCamera();
          setManualInput('');
          onResolvedSpillKit(matchedSpillKit, cleaned);
          onClose();
          return;
        }
      }

      setManualInput(cleaned);
      setLookupError(
        `Kode "${cleaned}" tidak cocok dengan inventaris APAR, Hydrant, Kotak Emergency, Kotak P3K, Eye Wash/Body Washer, maupun Spill Kit MHKN. Pastikan barcode adalah label resmi terdaftar.`
      );
    },
    [
      aparUnits,
      hydrantUnits,
      kotakK3Units,
      kotakP3kUnits,
      eyeWashUnits,
      spillKitRecords,
      onClose,
      onResolvedHydrant,
      onResolvedKotakK3,
      onResolvedKotakP3k,
      onResolvedEyeWash,
      onResolvedSpillKit,
      onResolvedUnit,
      stopCamera,
    ]
  );

  const startCamera = async () => {
    setCameraError(null);
    setLookupError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Kamera tidak tersedia pada browser ini. Anda dapat mengunggah foto barcode atau memindai memakai scanner USB / ketik nomor APAR di bawah.'
      );
      return;
    }

    let nativeDetector: NativeBarcodeDetectorLike | null = null;
    if (typeof window !== 'undefined' && typeof window.BarcodeDetector === 'function') {
      try {
        nativeDetector = new window.BarcodeDetector({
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
              // 1. Try native BarcodeDetector (reads both 1D Code-128 barcodes & 2D QR codes)
              if (nativeDetector) {
                try {
                  const detected = await nativeDetector.detect(vid);
                  const found = detected.find((d) => d.rawValue && d.rawValue.trim());
                  if (found?.rawValue) {
                    handleDecodedValue(found.rawValue);
                    return;
                  }
                } catch {
                  // fall through to jsQR
                }
              }

              // 2. Universal jsQR fallback for 2D QR codes on all browsers
              canvas.width = vid.videoWidth;
              canvas.height = vid.videoHeight;
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
                  inversionAttempts: 'attemptBoth',
                });
                if (decoded?.data) {
                  handleDecodedValue(decoded.data);
                  return;
                }
              }
            } finally {
              busy = false;
            }
          }
          if (streamRef.current) {
            rafRef.current = requestAnimationFrame(scanLoop);
          }
        };

        rafRef.current = requestAnimationFrame(scanLoop);
      });
    } catch {
      stopCamera();
      setCameraError(
        'Izin kamera ditolak atau perangkat tidak memiliki kamera aktif. Gunakan unggah gambar barcode atau input manual di bawah.'
      );
    }
  };

  const handleUploadBarcodeImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setScanningImage(true);
    setLookupError(null);
    setCameraError(null);

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
        reader.readAsDataURL(file);
      });

      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Gambar tidak valid.'));
        image.src = dataUrl;
      });

      // Try native BarcodeDetector first (reads 1D Code-128 and 2D QR)
      if (typeof window !== 'undefined' && typeof window.BarcodeDetector === 'function') {
        try {
          const detector = new window.BarcodeDetector({
            formats: ['code_128', 'code_39', 'ean_13', 'qr_code'],
          });
          const results = await detector.detect(img);
          const found = results.find((r) => r.rawValue && r.rawValue.trim());
          if (found?.rawValue) {
            handleDecodedValue(found.rawValue);
            return;
          }
        } catch {
          // continue to jsQR
        }
      }

      // Universal jsQR scan on uploaded image
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });
        if (decoded?.data) {
          handleDecodedValue(decoded.data);
          return;
        }
      }

      setLookupError(
        'Barcode/QR pada gambar tidak terbaca. Pastikan foto jelas atau ketik nomor APAR secara langsung.'
      );
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Gagal memindai gambar barcode.');
    } finally {
      setScanningImage(false);
    }
  };

  const quickSuggestions = useMemo(() => {
    const q = manualInput.trim().toLowerCase();
    const aparMatches = (
      !q
        ? aparUnits.slice(0, 4)
        : aparUnits.filter(
            (u) =>
              u.nomor.toLowerCase().includes(q) ||
              u.posisi.toLowerCase().includes(q) ||
              u.lantai.toLowerCase().includes(q) ||
              getAparBarcodeValue(u).toLowerCase().includes(q)
          )
    ).map((u) => ({
      kind: 'APAR' as const,
      id: `apar-${u.id}`,
      nomor: u.nomor,
      subtitle: `${u.posisi} · ${u.lantai}`,
      code: getAparBarcodeValue(u),
    }));

    const hydrantMatches = (
      !q
        ? hydrantUnits.slice(0, 4)
        : hydrantUnits.filter(
            (u) =>
              u.nomor.toLowerCase().includes(q) ||
              u.lokasi.toLowerCase().includes(q) ||
              u.lantai.toLowerCase().includes(q) ||
              getHydrantBarcodeValue(u).toLowerCase().includes(q)
          )
    ).map((u) => ({
      kind: 'HYDRANT' as const,
      id: `hyd-${u.id}`,
      nomor: u.nomor,
      subtitle: `${u.lokasi} · ${u.lantai}`,
      code: getHydrantBarcodeValue(u),
    }));

    const spillKitMatches = (
      !q
        ? spillKitRecords.slice(0, 3)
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
    ).map((rec) => ({
      kind: 'SPILL KIT' as const,
      id: `spk-${rec.id}`,
      nomor: rec.inventoryData?.assetCode || rec.code,
      subtitle: `${rec.inventoryData?.itemName || rec.title} · ${rec.location}`,
      code: getSpillKitBarcodeValue(rec),
    }));

    const kotakK3Matches = (
      !q
        ? kotakK3Units.slice(0, 2)
        : kotakK3Units.filter(
            (u) =>
              'kotak emergency box k3'.includes(q) ||
              u.lantai.toLowerCase().includes(q) ||
              u.posisi.toLowerCase().includes(q) ||
              u.nomor.toLowerCase().includes(q) ||
              u.nomor.toLowerCase().replace(/^kk3-/, 'k3 ').includes(q) ||
              getKotakK3BarcodeValue(u).toLowerCase().includes(q)
          )
    ).map((u) => ({
      kind: 'KOTAK EMERGENCY' as const,
      id: `kk3-${u.id}`,
      nomor: u.nomor,
      subtitle: `${u.posisi} · ${u.lantai}`,
      code: getKotakK3BarcodeValue(u),
    }));

    const kotakP3kMatches = (
      !q
        ? kotakP3kUnits.slice(0, 2)
        : kotakP3kUnits.filter(
            (u) =>
              u.nomor.toLowerCase().includes(q) ||
              u.lokasi.toLowerCase().includes(q) ||
              u.lantai.toLowerCase().includes(q) ||
              getKotakP3kBarcodeValue(u).toLowerCase().includes(q)
          )
    ).map((u) => ({
      kind: 'KOTAK P3K' as const,
      id: `p3k-${u.id}`,
      nomor: u.nomor,
      subtitle: `${u.lokasi} · ${u.lantai}`,
      code: getKotakP3kBarcodeValue(u),
    }));

    const eyeWashMatches = (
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
    ).map((u) => ({
      kind: u.equipmentType === 'Body Washer' ? ('BODY WASHER' as const) : ('EYE WASH' as const),
      id: `ew-${u.id}`,
      nomor: u.nomor,
      subtitle: `${u.unitArea} · ${u.lantai}`,
      code: getEyeWashBarcodeValue(u),
    }));

    return [
      ...kotakP3kMatches,
      ...eyeWashMatches,
      ...kotakK3Matches,
      ...spillKitMatches,
      ...hydrantMatches,
      ...aparMatches,
    ].slice(0, 10);
  }, [aparUnits, hydrantUnits, kotakK3Units, kotakP3kUnits, eyeWashUnits, spillKitRecords, manualInput]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Scan QR Barcode Ceklis HSE MHKN"
    >
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl my-auto overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0054A6]/10 dark:bg-sky-500/15 flex items-center justify-center shrink-0">
              <Barcode className="w-5 h-5 text-[#0054A6] dark:text-sky-400" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#00A651] dark:text-emerald-400">
                Pemindai QR Terpadu Ceklis HSE · MHKN
              </p>
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white truncate">
                Scan QR APAR, Hydrant, Kotak Emergency, P3K, Eye Wash &amp; Spill Kit
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Tutup pemindai barcode"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Arahkan kamera ke kartu <strong>Barcode QR APAR, Hydrant, Kotak Emergency, Kotak P3K, Eye Wash/Body Washer, atau Spill Kit B3</strong> atau pindai memakai
            scanner USB untuk langsung membuka <strong>Kartu Pemeriksaan / Checklist</strong> unit tersebut.
          </p>

          {/* Action Buttons: Camera & Image Upload */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {!cameraActive ? (
              <button
                type="button"
                onClick={startCamera}
                className="min-h-[42px] px-4 rounded-xl bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <span>Aktifkan Kamera Scan</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopCamera}
                className="min-h-[42px] px-4 rounded-xl border border-[#8BBCE6] dark:border-sky-700 bg-[#EFF6FC] dark:bg-sky-950/40 text-[#003B73] dark:text-sky-200 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <CameraOff className="w-4 h-4" />
                <span>Hentikan Kamera</span>
              </button>
            )}

            <button
              type="button"
              disabled={scanningImage}
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <ImageUp className="w-4 h-4 text-[#00A651]" />
              <span>{scanningImage ? 'Memindai Gambar...' : 'Scan dari Foto Label'}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleUploadBarcodeImage}
              className="hidden"
            />
          </div>

          {/* Live Camera Viewfinder */}
          {cameraActive && (
            <div className="relative rounded-xl overflow-hidden bg-slate-950 aspect-[4/3] max-h-[260px] w-full flex items-center justify-center">
              <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
              <canvas ref={canvasRef} className="hidden" />
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="w-56 h-36 border-2 border-[#00A651] rounded-xl shadow-[0_0_0_9999px_rgba(15,23,42,0.45)]" />
              </div>
              <p className="absolute bottom-2.5 left-0 right-0 text-center text-[11px] font-medium text-white">
                Posisikan Barcode / QR APAR di dalam kotak pemindai
              </p>
            </div>
          )}

          {cameraError && (
            <p className="text-xs text-[#003B73] dark:text-sky-200 bg-[#EFF6FC] dark:bg-sky-950/40 border border-[#B8D4EE] dark:border-sky-800 rounded-xl px-3.5 py-2.5">
              {cameraError}
            </p>
          )}

          {lookupError && (
            <p className="text-xs text-[#003B73] dark:text-sky-200 bg-[#EFF6FC] dark:bg-sky-950/40 border border-[#B8D4EE] dark:border-sky-800 rounded-xl px-3.5 py-2.5">
              {lookupError}
            </p>
          )}

          {/* USB Scanner / Manual Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleDecodedValue(manualInput);
            }}
            className="flex gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={manualInputRef}
                type="text"
                value={manualInput}
                onChange={(e) => {
                  setManualInput(e.target.value);
                  setLookupError(null);
                }}
                placeholder="Scan QR atau ketik kode (cth: AB-01 / HB-01 / K3 L1-03 / P3K-A-01 / EW-B-01)"
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:border-[#0054A6]"
              />
            </div>
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-xl bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Buka Kartu
            </button>
          </form>

          {/* Quick Pick Matching Units */}
          {quickSuggestions.length > 0 && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {manualInput.trim() ? 'Hasil Pencocokan Barcode:' : 'Pilih Cepat Label Terdaftar:'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[180px] overflow-y-auto">
                {quickSuggestions.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => handleDecodedValue(u.code)}
                    className="text-left px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#0054A6] hover:bg-sky-50/50 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center justify-between gap-2"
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
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#00A651] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
