import React, { useEffect, useRef, useState } from 'react';
import { Check, Eraser, PenTool, RotateCcw, Trash2, X } from 'lucide-react';
import { isDigitalSignatureImage } from '../utils/incidentWorkflow';

interface StrokePoint {
  x: number;
  y: number;
}

interface StrokePath {
  color: string;
  width: number;
  points: StrokePoint[];
}

export interface DigitalSignatureModalProps {
  open: boolean;
  title?: string;
  signerName?: string;
  initialValue?: string;
  onClose: () => void;
  onSave: (pngDataUrl: string) => void;
}

const INK_OPTIONS = [
  { id: 'navy', label: 'Biru Tua', hex: '#0F2C59' },
  { id: 'black', label: 'Hitam', hex: '#0F172A' },
] as const;

export function DigitalSignatureModal({
  open,
  title = 'Tanda Tangan Digital',
  signerName,
  initialValue,
  onClose,
  onSave,
}: DigitalSignatureModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [inkColor, setInkColor] = useState<string>(INK_OPTIONS[0].hex);
  const [strokes, setStrokes] = useState<StrokePath[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const activeStrokeRef = useRef<StrokePath | null>(null);
  const [backgroundImg, setBackgroundImg] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setStrokes([]);
    activeStrokeRef.current = null;
    if (isDigitalSignatureImage(initialValue)) {
      const img = new Image();
      img.onload = () => setBackgroundImg(img);
      img.onerror = () => setBackgroundImg(null);
      img.src = initialValue!;
    } else {
      setBackgroundImg(null);
    }
  }, [open, initialValue]);

  const redrawCanvas = (nextStrokes: StrokePath[], bgImg: HTMLImageElement | null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.clientWidth || 520;
    const height = canvas.clientHeight || 200;
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    if (bgImg) {
      const ratio = Math.min((width - 16) / Math.max(1, bgImg.width), (height - 16) / Math.max(1, bgImg.height));
      const drawW = bgImg.width * ratio;
      const drawH = bgImg.height * ratio;
      ctx.drawImage(bgImg, (width - drawW) / 2, (height - drawH) / 2, drawW, drawH);
    }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const stroke of nextStrokes) {
      if (stroke.points.length === 0) continue;
      ctx.strokeStyle = stroke.color;
      ctx.fillStyle = stroke.color;
      ctx.lineWidth = stroke.width;
      if (stroke.points.length === 1) {
        ctx.beginPath();
        ctx.arc(stroke.points[0].x, stroke.points[0].y, stroke.width / 2, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      for (let i = 1; i < stroke.points.length - 1; i += 1) {
        const midX = (stroke.points[i].x + stroke.points[i + 1].x) / 2;
        const midY = (stroke.points[i].y + stroke.points[i + 1].y) / 2;
        ctx.quadraticCurveTo(stroke.points[i].x, stroke.points[i].y, midX, midY);
      }
      const last = stroke.points[stroke.points.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    }
  };

  useEffect(() => {
    if (!open) return;
    const raf = window.requestAnimationFrame(() => redrawCanvas(strokes, backgroundImg));
    return () => window.cancelAnimationFrame(raf);
  }, [open, strokes, backgroundImg]);

  if (!open) return null;

  const getRelativePoint = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getRelativePoint(e);
    const newStroke: StrokePath = { color: inkColor, width: 2.6, points: [pt] };
    activeStrokeRef.current = newStroke;
    setIsDrawing(true);
    setStrokes((prev) => [...prev, newStroke]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !activeStrokeRef.current) return;
    e.preventDefault();
    const pt = getRelativePoint(e);
    const current = activeStrokeRef.current;
    const last = current.points[current.points.length - 1];
    if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 1.2) return;
    current.points = [...current.points, pt];
    setStrokes((prev) => {
      if (prev.length === 0) return [current];
      const next = prev.slice(0, -1);
      next.push({ ...current });
      return next;
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    activeStrokeRef.current = null;
    setIsDrawing(false);
  };

  const handleUndo = () => {
    setStrokes((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setStrokes([]);
    setBackgroundImg(null);
  };

  const hasContent = strokes.length > 0 || backgroundImg !== null;

  const handleApply = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasContent) return;
    const dataUrl = canvas.toDataURL('image/png');
    onSave(dataUrl);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[90] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-lg my-auto max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-700 shadow-2xl">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#0054A6]/10 dark:bg-sky-500/15 text-[#0054A6] dark:text-sky-300 flex items-center justify-center shrink-0">
              <PenTool className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
                {title}
              </h3>
              {signerName && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Penandatangan: {signerName}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel tanda tangan"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-slate-500 dark:text-slate-400 font-medium">Tinta:</span>
              {INK_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setInkColor(opt.hex)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                    inkColor === opt.hex
                      ? 'border-[#0054A6] bg-[#0054A6]/10 text-[#0054A6] dark:border-sky-400 dark:text-sky-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: opt.hex }}
                  />
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={strokes.length === 0}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Urungkan</span>
              </button>
              <button
                type="button"
                onClick={handleClear}
                disabled={!hasContent}
                className="px-2.5 py-1 rounded-lg border border-red-200 dark:border-red-900/60 text-[11px] font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
              >
                <Eraser className="w-3 h-3" />
                <span>Hapus</span>
              </button>
            </div>
          </div>

          <div className="relative rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-600 bg-white overflow-hidden">
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="w-full h-48 touch-none cursor-crosshair block"
            />
            {!hasContent && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-slate-400 select-none">
                <PenTool className="w-5 h-5 mb-1 opacity-60" />
                <span className="text-xs font-medium px-4 text-center">
                  Goreskan tanda tangan menggunakan mouse, trackpad, atau layar sentuh
                </span>
              </div>
            )}
            <div className="pointer-events-none absolute bottom-5 left-8 right-8 border-b border-slate-300/80" />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleApply}
              disabled={!hasContent}
              className="h-9 px-4 rounded-lg bg-[#0054A6] hover:bg-[#003F7D] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Terapkan Tanda Tangan</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export interface DigitalSignatureFieldProps {
  label?: string;
  signerName?: string;
  value?: string;
  onChange: (value: string) => void;
  compact?: boolean;
  disabled?: boolean;
}

export function DigitalSignatureField({
  label = 'Tanda Tangan Digital',
  signerName,
  value,
  onChange,
  compact = false,
  disabled = false,
}: DigitalSignatureFieldProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const hasImageSig = isDigitalSignatureImage(value);

  return (
    <div className="space-y-1.5">
      {label && (
        <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
          {label}
        </span>
      )}
      <div
        className={`rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/50 flex flex-col items-center justify-between gap-2 ${
          compact ? 'p-2 min-h-[76px]' : 'p-2.5 min-h-[96px]'
        }`}
      >
        {hasImageSig ? (
          <img
            src={value}
            alt={`Tanda tangan ${signerName || label}`}
            className="max-h-14 w-auto max-w-full object-contain bg-white/95 rounded px-2 py-0.5 border border-slate-200"
          />
        ) : value && value.trim() ? (
          <div className="text-xs italic font-display font-semibold text-slate-700 dark:text-slate-200 py-1.5">
            {value}
          </div>
        ) : (
          <span className="text-[11px] text-slate-400 dark:text-slate-500 py-2">
            Belum ditandatangani
          </span>
        )}

        {!disabled && (
          <div className="flex items-center gap-1.5 w-full justify-center">
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="px-2.5 py-1 rounded-md bg-[#0054A6] hover:bg-[#003F7D] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <PenTool className="w-3 h-3" />
              <span>{hasImageSig ? 'Ubah TTD' : 'Tanda Tangani'}</span>
            </button>
            {value && (
              <button
                type="button"
                onClick={() => onChange('')}
                aria-label="Hapus tanda tangan"
                className="p-1 rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-600 hover:border-red-200 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
        )}
      </div>

      <DigitalSignatureModal
        open={modalOpen}
        title={label}
        signerName={signerName}
        initialValue={value}
        onClose={() => setModalOpen(false)}
        onSave={onChange}
      />
    </div>
  );
}

/**
 * Renders either a transparent PNG digital signature or legacy plain-text signature cleanly
 * inside printable document sheets and modals.
 */
export function SignatureImageOrText({
  value,
  alt = 'Tanda tangan digital',
  className = 'max-h-12 w-auto max-w-[150px] object-contain mx-auto',
}: {
  value?: string;
  alt?: string;
  className?: string;
}) {
  if (!value) return null;
  if (isDigitalSignatureImage(value)) {
    return <img src={value} alt={alt} className={className} />;
  }
  return (
    <span className="font-display italic font-semibold text-slate-800 text-xs">{value}</span>
  );
}
