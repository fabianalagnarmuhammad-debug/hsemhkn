import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Eraser, PenTool } from 'lucide-react';

interface TpsInlineParafPadProps {
  value: string;
  onChange: (dataUrl: string) => void;
  officerName?: string;
  label?: string;
  required?: boolean;
  height?: number;
}

export function TpsInlineParafPad({
  value,
  onChange,
  officerName,
  label = 'Paraf Petugas Pencatat (Wajib sebelum Simpan)',
  required = true,
  height = 128,
}: TpsInlineParafPadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const hasStrokeRef = useRef(false);
  const [hasDrawn, setHasDrawn] = useState(Boolean(value));

  useEffect(() => {
    setHasDrawn(Boolean(value));
    if (!value && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
      hasStrokeRef.current = false;
    }
  }, [value]);

  // Render existing data URL if loaded externally
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !value || !value.startsWith('data:image/')) return;
    if (hasStrokeRef.current) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    };
    img.src = value;
  }, [value]);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getCoords(e);
    isDrawingRef.current = true;
    hasStrokeRef.current = true;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.1, y + 0.1);
    ctx.stroke();
    setHasDrawn(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const finishStroke = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.closePath();
    if (hasStrokeRef.current) {
      try {
        onChange(canvas.toDataURL('image/png'));
      } catch {
        // Ignore export error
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
    setHasDrawn(false);
    onChange('');
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
          <PenTool className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
          <span>
            {label}
            {required ? ' *' : ''}
          </span>
        </span>
        <div className="flex items-center gap-2">
          {hasDrawn ? (
            <span className="text-[11px] font-semibold text-[#00A651] dark:text-emerald-400 inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Paraf siap</span>
            </span>
          ) : (
            <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
              Belum diparaf
            </span>
          )}
          <button
            type="button"
            onClick={handleClear}
            disabled={!hasDrawn}
            className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <Eraser className="w-3 h-3" />
            <span>Hapus</span>
          </button>
        </div>
      </div>

      <div
        className={`relative rounded-xl border-2 overflow-hidden bg-white transition-colors ${
          hasDrawn
            ? 'border-[#00A651]/70 dark:border-emerald-500/70'
            : 'border-dashed border-slate-300 dark:border-slate-600'
        }`}
      >
        <canvas
          ref={canvasRef}
          width={560}
          height={Math.round(height * 1.4)}
          style={{ height }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerLeave={finishStroke}
          onPointerCancel={finishStroke}
          className="w-full block touch-none cursor-crosshair bg-white"
        />

        {!hasDrawn && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-slate-400 px-3 text-center">
            <span className="text-xs font-semibold text-slate-500">
              Goreskan paraf petugas di area ini (jari / mouse)
            </span>
            <span className="text-[10px] text-slate-400 mt-0.5">
              {officerName?.trim()
                ? `Atas nama: ${officerName.trim()}`
                : 'Isi Nama Petugas & goreskan paraf sebelum submit'}
            </span>
          </div>
        )}

        <div className="pointer-events-none absolute left-3 right-3 bottom-2.5 border-b border-slate-200" />
      </div>
    </div>
  );
}
