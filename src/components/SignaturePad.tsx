import { useEffect, useRef, useState } from 'react';
import { PenTool, RotateCcw } from 'lucide-react';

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
