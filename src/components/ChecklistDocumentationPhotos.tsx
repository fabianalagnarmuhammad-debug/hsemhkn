import { useRef, useState } from 'react';
import { Camera, ImagePlus, Loader2, Trash2 } from 'lucide-react';
import type { ChecklistDocumentationPhoto } from '../types/hse';
import { compressImageFileToDataUrl } from '../utils/imageCompression';

export const MAX_CHECKLIST_DOCUMENTATION_PHOTOS = 6;

interface Props {
  photos: ChecklistDocumentationPhoto[];
  onChange: (photos: ChecklistDocumentationPhoto[]) => void;
  disabled?: boolean;
  label?: string;
  /** Batas foto; bawaan perilaku checklist (6). */
  maxPhotos?: number;
  /** Tampilan ringkas untuk sel tabel (mis. kolom Dokumentasi MCFA). */
  compact?: boolean;
}

/**
 * Isian Foto Dokumentasi bersama untuk semua pengisian checklist:
 * bisa lebih dari satu foto, terkompresi sebelum disimpan, tampil
 * sebagai thumbnail dan dapat dihapus satu per satu.
 */
export function ChecklistDocumentationPhotos({
  photos,
  onChange,
  disabled = false,
  label = 'Foto Dokumentasi Checklist',
  maxPhotos = MAX_CHECKLIST_DOCUMENTATION_PHOTOS,
  compact = false,
}: Props) {
  const cameraRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const room = maxPhotos - photos.length;
    if (room <= 0) {
      setError(`Maksimal ${maxPhotos} foto dokumentasi.`);
      return;
    }
    setProcessing(true);
    setError('');
    try {
      const picked = Array.from(files).slice(0, room);
      const next: ChecklistDocumentationPhoto[] = [];
      for (const file of picked) {
        if (!file.type.startsWith('image/')) continue;
        const dataUrl = await compressImageFileToDataUrl(file, {
          maxDim: 1600,
          quality: 0.78,
        });
        next.push({
          id: `dok-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          fileName: file.name,
          dataUrl,
          uploadedAt: new Date().toISOString(),
        });
      }
      if (next.length === 0) {
        setError('Berkas yang dipilih bukan foto/gambar.');
        return;
      }
      onChange([...photos, ...next]);
      if (files.length > room) {
        setError(
          `Hanya ${room} foto pertama yang ditambahkan (maksimal ${maxPhotos} foto).`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses foto dokumentasi.');
    } finally {
      setProcessing(false);
      if (cameraRef.current) cameraRef.current.value = '';
      if (galleryRef.current) galleryRef.current.value = '';
    }
  };

  const btnCls = compact
    ? 'min-h-[30px] px-2 rounded-md border border-[#0054A6]/35 bg-[#0054A6]/10 hover:bg-[#0054A6]/20 disabled:opacity-50 text-[#0054A6] dark:text-sky-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer'
    : 'min-h-[36px] px-3 rounded-lg border border-[#0054A6]/35 bg-[#0054A6]/10 hover:bg-[#0054A6]/20 disabled:opacity-50 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer';

  return (
    <div
      className={
        compact
          ? 'space-y-1.5'
          : 'rounded-lg border border-slate-200 dark:border-slate-700 p-3 space-y-2'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          {compact ? (
            <span className="font-normal text-slate-500 dark:text-slate-400">
              Foto {photos.length}/{maxPhotos}
            </span>
          ) : (
            <>
              {label}{' '}
              <span className="font-normal text-slate-500 dark:text-slate-400">
                ({photos.length}/{maxPhotos} foto, terkompresi)
              </span>
            </>
          )}
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            disabled={disabled || processing || photos.length >= maxPhotos}
            onClick={() => cameraRef.current?.click()}
            className={btnCls}
          >
            {processing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
            Ambil Foto
          </button>
          <button
            type="button"
            disabled={disabled || processing || photos.length >= maxPhotos}
            onClick={() => galleryRef.current?.click()}
            className={btnCls}
          >
            <ImagePlus className="w-3.5 h-3.5" />
            Pilih Foto
          </button>
        </div>
      </div>
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => void handleFiles(e.target.files)}
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => void handleFiles(e.target.files)}
      />
      {error && <p className="text-[11px] font-medium text-red-600 dark:text-red-400">{error}</p>}
      {photos.length === 0 ? (
        compact ? null : (
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Belum ada foto dokumentasi. Lampirkan foto kondisi unit/lokasi saat checklist diisi;
            foto ikut tampil pada export checklist.
          </p>
        )
      ) : (
        <div className={compact ? 'grid grid-cols-2 gap-1.5' : 'grid grid-cols-2 sm:grid-cols-3 gap-2'}>
          {photos.map((photo, idx) => (
            <figure
              key={photo.id || idx}
              className="relative overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            >
              <img
                src={photo.dataUrl}
                alt={`Foto dokumentasi ${idx + 1}`}
                className={compact ? 'h-16 w-full object-cover' : 'h-28 w-full object-cover'}
              />
              <figcaption className="px-2 py-1 text-[10px] text-slate-500 dark:text-slate-400 truncate">
                {idx + 1}. {photo.fileName || 'Foto dokumentasi'}
              </figcaption>
              {!disabled && (
                <button
                  type="button"
                  aria-label={`Hapus foto dokumentasi ${idx + 1}`}
                  onClick={() => onChange(photos.filter((_, i) => i !== idx))}
                  className="absolute right-1.5 top-1.5 min-h-[30px] px-2 rounded-md bg-white/95 text-rose-700 border border-rose-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" /> {compact ? '' : 'Hapus'}
                </button>
              )}
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}

/** Galeri baca-saja foto dokumentasi (detail/inspect). */
export function ChecklistDocumentationGallery({
  photos,
}: {
  photos?: ChecklistDocumentationPhoto[];
}) {
  if (!photos || photos.length === 0) return null;
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
        Foto Dokumentasi ({photos.length})
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {photos.map((photo, idx) => (
          <figure
            key={photo.id || idx}
            className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700"
          >
            <img
              src={photo.dataUrl}
              alt={`Foto dokumentasi ${idx + 1}`}
              className="h-28 w-full object-cover"
            />
            <figcaption className="px-2 py-1 text-[10px] text-slate-500 dark:text-slate-400 truncate">
              {idx + 1}. {photo.fileName || 'Foto dokumentasi'}
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
