import { useRef, useState } from 'react';
import { Check, Crop, RotateCcw } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

interface CropBox {
  x: number; // 0..1
  y: number; // 0..1
  w: number; // 0..1
  h: number; // 0..1
}

interface ImageCropperProps {
  src: string;
  onApply: (cropped: { base64: string; mimeType: string; previewUrl: string }) => void;
  onCancel?: () => void;
}

type DragMode =
  | { kind: 'move'; startX: number; startY: number; init: CropBox }
  | { kind: 'nw' | 'ne' | 'sw' | 'se'; startX: number; startY: number; init: CropBox }
  | null;

const FULL_BOX: CropBox = { x: 0.08, y: 0.08, w: 0.84, h: 0.84 };
const MIN_SIZE = 0.08;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function ImageCropper({ src, onApply, onCancel }: ImageCropperProps) {
  const { t } = useLanguage();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [box, setBox] = useState<CropBox>(FULL_BOX);
  const [drag, setDrag] = useState<DragMode>(null);

  const handlePointerDown = (kind: NonNullable<DragMode>['kind'], e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ kind, startX: e.clientX, startY: e.clientY, init: { ...box } });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!drag || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dx = (e.clientX - drag.startX) / rect.width;
    const dy = (e.clientY - drag.startY) / rect.height;
    const { init } = drag;

    if (drag.kind === 'move') {
      const x = clamp(init.x + dx, 0, 1 - init.w);
      const y = clamp(init.y + dy, 0, 1 - init.h);
      setBox({ ...init, x, y });
      return;
    }

    let left = init.x;
    let top = init.y;
    let right = init.x + init.w;
    let bottom = init.y + init.h;

    if (drag.kind === 'nw' || drag.kind === 'sw') {
      left = clamp(init.x + dx, 0, right - MIN_SIZE);
    }
    if (drag.kind === 'ne' || drag.kind === 'se') {
      right = clamp(init.x + init.w + dx, left + MIN_SIZE, 1);
    }
    if (drag.kind === 'nw' || drag.kind === 'ne') {
      top = clamp(init.y + dy, 0, bottom - MIN_SIZE);
    }
    if (drag.kind === 'sw' || drag.kind === 'se') {
      bottom = clamp(init.y + init.h + dy, top + MIN_SIZE, 1);
    }

    setBox({ x: left, y: top, w: right - left, h: bottom - top });
  };

  const handlePointerUp = () => {
    setDrag(null);
  };

  const applyCrop = (fullArea = false) => {
    const img = imgRef.current;
    if (!img || !img.naturalWidth || !img.naturalHeight) return;

    const targetBox = fullArea ? { x: 0, y: 0, w: 1, h: 1 } : box;
    const sx = Math.round(targetBox.x * img.naturalWidth);
    const sy = Math.round(targetBox.y * img.naturalHeight);
    const sw = Math.max(16, Math.round(targetBox.w * img.naturalWidth));
    const sh = Math.max(16, Math.round(targetBox.h * img.naturalHeight));

    const maxDim = 1600;
    let outW = sw;
    let outH = sh;
    if (outW > maxDim || outH > maxDim) {
      const scale = maxDim / Math.max(outW, outH);
      outW = Math.round(outW * scale);
      outH = Math.round(outH * scale);
    }

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
    const mimeType = 'image/jpeg';
    const dataUrl = canvas.toDataURL(mimeType, 0.88);
    const base64 = dataUrl.split(',')[1] || '';
    onApply({ base64, mimeType, previewUrl: dataUrl });
  };

  return (
    <div className="space-y-2.5 rounded-2xl border border-blue-200 bg-blue-50/40 p-3 dark:border-blue-900/40 dark:bg-blue-950/20">
      <div className="flex items-center justify-between text-[11px] font-bold text-accent-foreground">
        <span className="flex items-center gap-1.5">
          <Crop size={13} /> {t('cropper.hint')}
        </span>
        <button
          type="button"
          onClick={() => setBox({ x: 0, y: 0, w: 1, h: 1 })}
          className="flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[10px] font-bold text-gray-600 shadow-sm hover:bg-gray-100 dark:bg-gray-800 dark:text-gray-300"
        >
          <RotateCcw size={10} /> {t('cropper.fullPhoto')}
        </button>
      </div>

      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative mx-auto w-fit max-w-full select-none overflow-hidden rounded-xl bg-black/80 touch-none"
      >
        <img
          ref={imgRef}
          src={src}
          alt={t('cropper.title')}
          draggable={false}
          className="block max-h-[42dvh] sm:max-h-64 max-w-full object-contain opacity-45"
        />

        {/* Виділена область */}
        <div
          onPointerDown={e => handlePointerDown('move', e)}
          style={{
            left: `${box.x * 100}%`,
            top: `${box.y * 100}%`,
            width: `${box.w * 100}%`,
            height: `${box.h * 100}%`,
          }}
          className="absolute cursor-move touch-none border-2 border-blue-400 bg-white/10 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
        >
          {/* Сітка 3x3 */}
          <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-40">
            <div className="border-r border-b border-white/60" />
            <div className="border-r border-b border-white/60" />
            <div className="border-b border-white/60" />
            <div className="border-r border-b border-white/60" />
            <div className="border-r border-b border-white/60" />
            <div className="border-b border-white/60" />
            <div className="border-r border-white/60" />
            <div className="border-r border-white/60" />
            <div />
          </div>

          {/* Кутові маркери */}
          {(
            [
              ['nw', '-left-3.5 -top-3.5 sm:-left-2.5 sm:-top-2.5 cursor-nwse-resize'],
              ['ne', '-right-3.5 -top-3.5 sm:-right-2.5 sm:-top-2.5 cursor-nesw-resize'],
              ['sw', '-left-3.5 -bottom-3.5 sm:-left-2.5 sm:-bottom-2.5 cursor-nesw-resize'],
              ['se', '-right-3.5 -bottom-3.5 sm:-right-2.5 sm:-bottom-2.5 cursor-nwse-resize'],
            ] as const
          ).map(([corner, posClass]) => (
            <button
              key={corner}
              type="button"
              aria-label={`Resize ${corner}`}
              onPointerDown={e => handlePointerDown(corner, e)}
              className={`absolute h-7 w-7 sm:h-5 sm:w-5 touch-none rounded-full border-2 border-white bg-primary shadow-md ${posClass}`}
            />
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => applyCrop(false)}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary py-2 text-xs font-bold text-primary-foreground hover:bg-primary-hover"
        >
          <Check size={14} /> {t('cropper.applyCrop')}
        </button>
        <button
          type="button"
          onClick={() => applyCrop(true)}
          className="rounded-xl bg-white px-3 py-2 text-xs font-bold text-gray-700 shadow-sm hover:bg-gray-100 dark:bg-gray-800 dark:text-gray-200"
        >
          {t('cropper.useFull')}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl px-2.5 py-2 text-xs font-semibold text-gray-500 hover:bg-gray-200/60 dark:hover:bg-gray-800"
          >
            {t('common.cancel')}
          </button>
        )}
      </div>
    </div>
  );
}
