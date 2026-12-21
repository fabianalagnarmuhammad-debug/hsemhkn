import { useEffect, useRef, useState } from 'react';
import { Check, PenTool, RotateCcw, Trash2, X } from 'lucide-react';
import { SignatureModalShell } from './SignatureModalShell';

interface SignaturePadProps {
  value?: string;
  onChange: (dataUrl: string | undefined) => void;
  disabled?: boolean;
}

/**
 * Smooth touch/stylus/mouse digital handwritten signature & paraf pad.
 * Renders crisp dark ink on a white canvas and exports a compact PNG data URL.
 */
export function SignaturePad({ value, onChange, disabled = false }: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const hasStrokeRef = useRef(false);
  const [hasStroke, setHasStroke] = useState(Boolean(value));

  // Hydrate existing saved signature onto canvas when month/unit changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!value) {
      hasStrokeRef.current = false;
      setHasStroke(false);
      return;
    }

    const img = new Image();
    img.onload = () => {
      if (!canvasRef.current) return;
      const c = canvasRef.current.getContext('2d');
      if (!c) return;
      c.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      c.drawImage(img, 0, 0, canvasRef.current.width, canvasRef.current.height);
      hasStrokeRef.current = true;
      setHasStroke(true);
    };
    img.src = value;
  }, [value]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(rect.width, 1);
    const scaleY = canvas.height / Math.max(rect.height, 1);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getCanvasPoint(e);
    lastPointRef.current = pt;

    ctx.strokeStyle = '#0F172A';
    ctx.fillStyle = '#0F172A';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Draw initial dot for crisp taps
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 1.4, 0, Math.PI * 2);
    ctx.fill();

    hasStrokeRef.current = true;
    setHasStroke(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || disabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx || !lastPointRef.current) return;

    e.preventDefault();
    const pt = getCanvasPoint(e);
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPointRef.current = pt;
  };

  const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPointRef.current = null;
    const canvas = canvasRef.current;
    if (canvas) {
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
      if (hasStrokeRef.current) {
        onChange(canvas.toDataURL('image/png'));
      }
    }
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    hasStrokeRef.current = false;
    setHasStroke(false);
    onChange(undefined);
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5">
          <PenTool className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
          <span>Coretan Paraf / Tanda Tangan Digital *</span>
        </span>
        <button
          type="button"
          disabled={disabled || !hasStroke}
          onClick={handleClear}
          className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0054A6] dark:hover:text-sky-400 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Hapus Coretan</span>
        </button>
      </div>

      <div className="relative rounded-xl border border-slate-300 dark:border-slate-600 bg-white overflow-hidden select-none">
        <canvas
          ref={canvasRef}
          width={480}
          height={150}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className="w-full aspect-[480/150] h-auto block touch-none cursor-crosshair"
        />
        {/* Subtle signature baseline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-4 right-4 bottom-5 border-b border-dashed border-slate-300"
        />
        {!hasStroke && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="text-xs text-slate-400 font-medium px-3 text-center">
              Buat coretan paraf / tanda tangan di area ini
            </span>
          </div>
        )}
      </div>
    </div>
  );
}


interface SignaturePadFieldProps {
  value?: string;
  onChange: (dataUrl: string | undefined) => void;
  disabled?: boolean;
  /** Judul pop-up tanda tangan. */
  title?: string;
}

/**
 * Bidang tanda tangan ber tombol "Tanda Tangani": menekan tombol membuka
 * pop-up pad tanda tangan di tengah layar (lewat SignatureModalShell),
 * sehingga pad selalu langsung terlihat tanpa menggulir halaman/modal
 * formulir yang membungkusnya. Hasil coretan tampil sebagai pratinjau
 * kecil pada bidang ini.
 */
export function SignaturePadField({
  value,
  onChange,
  disabled = false,
  title = 'Tanda Tangan Digital',
}: SignaturePadFieldProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState<string | undefined>(value);

  const openModal = () => {
    setDraft(value);
    setModalOpen(true);
  };

  const handleDone = () => {
    onChange(draft);
    setModalOpen(false);
  };

  return (
    <div className="space-y-1.5">
      <div className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900/50 px-3 py-2.5 flex flex-col items-center justify-center gap-2 min-h-[84px]">
        {value ? (
          <img
            src={value}
            alt="Tanda tangan digital tersimpan"
            className="max-h-14 w-auto max-w-full object-contain bg-white rounded px-2 py-0.5 border border-slate-200"
          />
        ) : (
          <span className="text-[11px] text-slate-400 dark:text-slate-500">
            Belum ditandatangani
          </span>
        )}
        {!disabled && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={openModal}
              className="min-h-[36px] px-3 rounded-lg bg-[#0054A6] hover:bg-[#003F7D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>{value ? 'Ubah Tanda Tangan' : 'Tanda Tangani'}</span>
            </button>
            {value && (
              <button
                type="button"
                onClick={() => onChange(undefined)}
                aria-label="Hapus tanda tangan"
                className="min-h-[36px] px-2 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-500 hover:text-red-600 hover:border-red-200 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      <SignatureModalShell open={modalOpen} ariaLabel={title} onClose={() => setModalOpen(false)}>
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <PenTool className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
            {title}
          </h3>
          <button
            type="button"
            onClick={() => setModalOpen(false)}
            aria-label="Tutup panel tanda tangan"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-3.5">
          <SignaturePad value={draft} onChange={setDraft} />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[40px] px-4 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleDone}
              className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003F7D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Selesai</span>
            </button>
          </div>
        </div>
      </SignatureModalShell>
    </div>
  );
}
