import { useEffect, useRef, useState } from 'react';
import { Check, CheckCircle2, Eraser, PenTool, X } from 'lucide-react';
import { SignatureModalShell } from './SignatureModalShell';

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


/**
 * Bidang paraf petugas ber tombol "Tanda Tangani": pop-up pad paraf
 * muncul di tengah layar; hasil paraf tampil sebagai pratinjau kecil.
 * Props sama dengan TpsInlineParafPad agar mudah menggantikan pad
 * sebaris pada formulir logbook dan formulir publik TPS.
 */
export function TpsParafField(props: TpsInlineParafPadProps) {
  const { value, onChange, officerName, label = 'Paraf Petugas Pencatat (Wajib sebelum Simpan)', required = true } = props;
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState('');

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
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
          <PenTool className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
          <span>
            {label}
            {required ? ' *' : ''}
          </span>
        </span>
        {value ? (
          <span className="text-[11px] font-semibold text-[#00A651] dark:text-emerald-400 inline-flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Paraf siap</span>
          </span>
        ) : (
          <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
            Belum diparaf
          </span>
        )}
      </div>

      <div
        className={`rounded-xl border-2 bg-white dark:bg-slate-900/50 px-3 py-2.5 flex flex-col items-center justify-center gap-2 min-h-[84px] ${
          value
            ? 'border-[#00A651]/70 dark:border-emerald-500/70'
            : 'border-dashed border-slate-300 dark:border-slate-600'
        }`}
      >
        {value ? (
          <img
            src={value}
            alt="Paraf petugas tersimpan"
            className="max-h-14 w-auto max-w-full object-contain bg-white rounded px-2 py-0.5 border border-slate-200"
          />
        ) : (
          <span className="text-[11px] text-slate-400 dark:text-slate-500 text-center">
            {officerName?.trim()
              ? `Atas nama: ${officerName.trim()} — ketuk Tanda Tangani untuk memaraf`
              : 'Ketuk Tanda Tangani lalu goreskan paraf pada pop-up'}
          </span>
        )}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={openModal}
            className="min-h-[36px] px-3 rounded-lg bg-[#0054A6] hover:bg-[#003F7D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>{value ? 'Ubah Paraf' : 'Tanda Tangani'}</span>
          </button>
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="min-h-[36px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 text-[11px] font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <Eraser className="w-3 h-3" />
              <span>Hapus</span>
            </button>
          )}
        </div>
      </div>

      <SignatureModalShell open={modalOpen} ariaLabel={label} onClose={() => setModalOpen(false)}>
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <PenTool className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
            {label}
          </h3>
          <button
            type="button"
            onClick={() => setModalOpen(false)}
            aria-label="Tutup panel paraf"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-3.5">
          <TpsInlineParafPad
            value={draft}
            onChange={setDraft}
            officerName={officerName}
            label={label}
            required={required}
            height={props.height}
          />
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
