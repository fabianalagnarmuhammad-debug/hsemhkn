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
  const [scanMode, setScanMode] = useState<'camera' | 'upload'>('camera');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [scanningImage, setScanningImage] = useState(false);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);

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
      setUploadedPreviewUrl(null);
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
    (rawValue: string): boolean => {
      const cleaned = rawValue.trim();
      if (!cleaned) return false;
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
          return true;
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
          return true;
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
          return true;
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
          return true;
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
          return true;
        }
      }

      const matchedApar = resolveAparFromBarcode(cleaned, aparUnits);
      if (matchedApar) {
        stopCamera();
        setManualInput('');
        onResolvedUnit(matchedApar, cleaned);
        onClose();
        return true;
      }

      if (onResolvedHydrant && hydrantUnits.length > 0) {
        const matchedHydrant = resolveHydrantFromBarcode(cleaned, hydrantUnits);
        if (matchedHydrant) {
          stopCamera();
          setManualInput('');
          onResolvedHydrant(matchedHydrant, cleaned);
          onClose();
          return true;
        }
      }

      if (onResolvedKotakK3 && kotakK3Units.length > 0) {
        const matchedK3 = resolveKotakK3FromBarcode(cleaned, kotakK3Units);
        if (matchedK3) {
          stopCamera();
          setManualInput('');
          onResolvedKotakK3(matchedK3, cleaned);
          onClose();
          return true;
        }
      }

      if (onResolvedKotakP3k && kotakP3kUnits.length > 0) {
        const matchedP3k = resolveKotakP3kFromBarcode(cleaned, kotakP3kUnits);
        if (matchedP3k) {
          stopCamera();
          setManualInput('');
          onResolvedKotakP3k(matchedP3k, cleaned);
          onClose();
          return true;
        }
      }

      if (onResolvedEyeWash && eyeWashUnits.length > 0) {
        const matchedEw = resolveEyeWashFromBarcode(cleaned, eyeWashUnits);
        if (matchedEw) {
          stopCamera();
          setManualInput('');
          onResolvedEyeWash(matchedEw, cleaned);
          onClose();
          return true;
        }
      }

      if (onResolvedSpillKit && spillKitRecords.length > 0) {
        const matchedSpillKit = resolveSpillKitFromBarcode(cleaned, spillKitRecords);
        if (matchedSpillKit) {
          stopCamera();
          setManualInput('');
          onResolvedSpillKit(matchedSpillKit, cleaned);
          onClose();
          return true;
        }
      }

      setManualInput(cleaned);
      setLookupError(
        `Kode "${cleaned}" tidak cocok dengan inventaris APAR, Hidran, Kotak Darurat, Kotak P3K, pencuci mata/Pancuran Badan, maupun Kit Penanganan Tumpahan MHKN. Pastikan barcode adalah label resmi terdaftar.`
      );
      return false;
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
        'Kamera tidak tersedia pada browser ini. Anda dapat mengunggah foto barcode atau memindai memakai pemindai USB / ketik nomor APAR di bawah.'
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

  const decodeImageFile = async (file: File) => {
    setScanningImage(true);
    setLookupError(null);
    setCameraError(null);

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
        reader.readAsDataURL(file);
      });
      setUploadedPreviewUrl(dataUrl);

      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Gambar tidak valid.'));
        image.src = dataUrl;
      });

      // 1. Try native BarcodeDetector first (reads 1D Code-128 and 2D QR)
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
          // continue to multi-pass jsQR
        }
      }

      // 2. Multi-pass jsQR scan (full image, resized 1200px, and center-crop 75% for smartphone photos)
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        const tryRegion = (sx: number, sy: number, sw: number, sh: number, maxDim: number): string | null => {
          const scale = Math.min(1, maxDim / Math.max(1, sw, sh));
          const dw = Math.max(1, Math.round(sw * scale));
          const dh = Math.max(1, Math.round(sh * scale));
          canvas.width = dw;
          canvas.height = dh;
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
          const imageData = ctx.getImageData(0, 0, dw, dh);
          const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'attemptBoth',
          });
          return decoded?.data ?? null;
        };

        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const attempts: Array<() => string | null> = [
          () => tryRegion(0, 0, w, h, 1400),
          () => tryRegion(0, 0, w, h, 800),
          () => tryRegion(w * 0.12, h * 0.12, w * 0.76, h * 0.76, 1000),
          () => tryRegion(0, 0, w, h, 2400),
        ];

        for (const attempt of attempts) {
          const hit = attempt();
          if (hit) {
            handleDecodedValue(hit);
            return;
          }
        }
      }

      setLookupError(
        'Barcode/QR pada foto tidak terbaca. Pastikan foto fokus & terang, atau cari kode inventaris di kolom pencarian di bawah.'
      );
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Gagal memindai gambar barcode.');
    } finally {
      setScanningImage(false);
    }
  };

  const handleUploadBarcodeImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await decodeImageFile(file);
  };

  const quickSuggestions = useMemo(() => {
    const q = manualInput.trim().toLowerCase();

    const finishAndClose = (invoke: () => void) => {
      stopCamera();
      setLookupError(null);
      setManualInput('');
      invoke();
      onClose();
    };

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
    ).map((u) => {
      const code = getAparBarcodeValue(u);
      return {
        kind: 'APAR' as const,
        id: `apar-${u.id}`,
        nomor: u.nomor,
        subtitle: `${u.posisi} · ${u.lantai}`,
        code,
        triggerOpen: () => finishAndClose(() => onResolvedUnit(u, code)),
      };
    });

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
    ).map((u) => {
      const code = getHydrantBarcodeValue(u);
      return {
        kind: 'HYDRANT' as const,
        id: `hyd-${u.id}`,
        nomor: u.nomor,
        subtitle: `${u.lokasi} · ${u.lantai}`,
        code,
        triggerOpen: () =>
          onResolvedHydrant
            ? finishAndClose(() => onResolvedHydrant(u, code))
            : handleDecodedValue(code),
      };
    });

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
    ).map((rec) => {
      const code = getSpillKitBarcodeValue(rec);
      return {
        kind: 'SPILL KIT' as const,
        id: `spk-${rec.id}`,
        nomor: rec.inventoryData?.assetCode || rec.code,
        subtitle: `${rec.inventoryData?.itemName || rec.title} · ${rec.location}`,
        code,
        triggerOpen: () =>
          onResolvedSpillKit
            ? finishAndClose(() => onResolvedSpillKit(rec, code))
            : handleDecodedValue(code),
      };
    });

    const kotakK3Matches = (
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
        kind: 'KOTAK EMERGENCY' as const,
        id: `kk3-${u.id}`,
        nomor: u.nomor,
        subtitle: `${u.posisi} · ${u.lantai}`,
        code,
        triggerOpen: () =>
          onResolvedKotakK3
            ? finishAndClose(() => onResolvedKotakK3(u, code))
            : handleDecodedValue(code),
      };
    });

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
    ).map((u) => {
      const code = getKotakP3kBarcodeValue(u);
      return {
        kind: 'KOTAK P3K' as const,
        id: `p3k-${u.id}`,
        nomor: u.nomor,
        subtitle: `${u.lokasi} · ${u.lantai}`,
        code,
        triggerOpen: () =>
          onResolvedKotakP3k
            ? finishAndClose(() => onResolvedKotakP3k(u, code))
            : handleDecodedValue(code),
      };
    });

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
    ).map((u) => {
      const code = getEyeWashBarcodeValue(u);
      return {
        kind: u.equipmentType === 'Body Washer' ? ('BODY WASHER' as const) : ('EYE WASH' as const),
        id: `ew-${u.id}`,
        nomor: u.nomor,
        subtitle: `${u.unitArea} · ${u.lantai}`,
        code,
        triggerOpen: () =>
          onResolvedEyeWash
            ? finishAndClose(() => onResolvedEyeWash(u, code))
            : handleDecodedValue(code),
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
    onClose,
    onResolvedUnit,
    onResolvedHydrant,
    onResolvedKotakK3,
    onResolvedKotakP3k,
    onResolvedEyeWash,
    onResolvedSpillKit,
    handleDecodedValue,
    stopCamera,
  ]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Scan QR Barcode Daftar Periksa HSE MHKN"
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
          {/* Clear 2-Mode Switcher: Scan Kamera vs Upload Foto Barcode */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setScanMode('camera');
                setLookupError(null);
              }}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                scanMode === 'camera'
                  ? 'bg-[#0054A6] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Camera className="w-4 h-4" />
              <span>Scan Kamera</span>
            </button>
            <button
              type="button"
              onClick={() => {
                stopCamera();
                setScanMode('upload');
                setLookupError(null);
              }}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                scanMode === 'upload'
                  ? 'bg-[#00A651] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ImageUp className="w-4 h-4" />
              <span>Unggah Foto Barcode</span>
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleUploadBarcodeImage}
            className="hidden"
          />

          {/* MODE 1: Live Camera Scanner */}
          {scanMode === 'camera' ? (
            <div className="space-y-3">
              {!cameraActive ? (
                <div className="rounded-xl border border-dashed border-[#0054A6]/35 dark:border-sky-500/40 bg-[#EFF6FC]/60 dark:bg-sky-950/25 p-5 text-center space-y-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#0054A6]/12 dark:bg-sky-500/20 text-[#0054A6] dark:text-sky-300 flex items-center justify-center mx-auto">
                    <Camera className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      Scan Langsung Menggunakan Kamera
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      Arahkan kamera ke stiker QR APAR, Hydrant, Kotak Emergency, P3K, Eye Wash, atau Spill Kit.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={startCamera}
                    className="min-h-[40px] px-5 rounded-xl bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Aktifkan Kamera Scan</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="relative rounded-xl overflow-hidden bg-slate-950 aspect-[4/3] max-h-[250px] w-full flex items-center justify-center">
                    <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
                    <canvas ref={canvasRef} className="hidden" />
                    <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                      <div className="w-48 h-48 border-2 border-[#00A651] rounded-xl shadow-[0_0_0_9999px_rgba(15,23,42,0.45)]" />
                    </div>
                    <p className="absolute bottom-2.5 left-0 right-0 text-center text-[11px] font-medium text-white">
                      Posisikan QR Barcode di dalam kotak pemindai
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="w-full min-h-[38px] px-4 rounded-xl border border-[#8BBCE6] dark:border-sky-700 bg-[#EFF6FC] dark:bg-sky-950/40 text-[#003B73] dark:text-sky-200 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <CameraOff className="w-4 h-4" />
                    <span>Hentikan Kamera</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* MODE 2: Upload Foto Barcode */
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) void decodeImageFile(dropped);
              }}
              className="rounded-xl border-2 border-dashed border-[#00A651]/45 dark:border-emerald-500/45 bg-emerald-50/50 dark:bg-emerald-950/20 p-5 text-center space-y-3"
            >
              {uploadedPreviewUrl ? (
                <img
                  src={uploadedPreviewUrl}
                  alt="Pratinjau foto barcode"
                  className="max-h-36 mx-auto rounded-lg border border-slate-200 dark:border-slate-700 object-contain bg-white"
                />
              ) : (
                <div className="w-11 h-11 rounded-2xl bg-[#00A651]/15 text-[#008742] dark:text-emerald-300 flex items-center justify-center mx-auto">
                  <ImageUp className="w-5 h-5" />
                </div>
              )}
              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Unggah Foto Stiker / Gambar Barcode QR
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  Pilih foto barcode dari galeri HP atau komputer (JPG, PNG, WebP) untuk langsung membuka kartu ceklisnya.
                </p>
              </div>
              <button
                type="button"
                disabled={scanningImage}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[40px] px-5 rounded-xl bg-[#00A651] hover:bg-[#008742] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ImageUp className="w-4 h-4" />
                <span>{scanningImage ? 'Membaca Barcode dari Foto...' : 'Pilih Foto Barcode'}</span>
              </button>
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

          {/* Inventory Code Search Below Scanner */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="scanner-inventory-search"
                className="text-xs font-bold text-slate-800 dark:text-slate-100"
              >
                Cari Ceklis Berdasarkan Kode Inventaris
              </label>
              <span className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400">
                {manualInput.trim() ? `${quickSuggestions.length} cocok` : '6 Kategori Alat'}
              </span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = manualInput.trim();
                if (!trimmed) return;
                if (handleDecodedValue(trimmed)) {
                  return;
                }
                if (quickSuggestions.length > 0) {
                  quickSuggestions[0].triggerOpen();
                }
              }}
              className="flex gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="scanner-inventory-search"
                  ref={manualInputRef}
                  type="text"
                  value={manualInput}
                  onChange={(e) => {
                    setManualInput(e.target.value);
                    setLookupError(null);
                  }}
                  placeholder="Ketik kode inventaris (cth: AB-01, HB-01, EW-SH-01, MHKN-SPK-B-01, P3K-A-01)"
                  className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:border-[#0054A6]"
                />
              </div>
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-xl bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Buka Ceklis
              </button>
            </form>

            {/* Quick Pick Matching Units */}
            {quickSuggestions.length > 0 ? (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {manualInput.trim()
                    ? 'Klik hasil kode inventaris untuk langsung mengisi daftar periksa:'
                    : 'Pilih cepat kode inventaris terdaftar:'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[185px] overflow-y-auto">
                  {quickSuggestions.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={u.triggerOpen}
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
            ) : (
              manualInput.trim() && (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-2 text-center">
                  Kode inventaris "{manualInput.trim()}" tidak ditemukan.
                </p>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
