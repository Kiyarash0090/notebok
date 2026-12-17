import React, { useEffect, useState } from 'react';
import { Download, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';

interface ImageLightboxProps {
  src: string | null;
  alt?: string;
  onClose: () => void;
}

export const ImageLightbox: React.FC<ImageLightboxProps> = ({
  src,
  alt = 'نمایش کامل تصویر',
  onClose,
}) => {
  const [scale, setScale] = useState(1);

  useEffect(() => {
    setScale(1);
  }, [src]);

  useEffect(() => {
    if (!src) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === '+' || e.key === '=') {
        setScale((s) => Math.min(3, +(s + 0.5).toFixed(2)));
      } else if (e.key === '-') {
        setScale((s) => Math.max(1, +(s - 0.5).toFixed(2)));
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [src, onClose]);

  if (!src) return null;

  const toggleZoom = (e: React.MouseEvent) => {
    e.stopPropagation();
    setScale((s) => (s > 1 ? 1 : 2));
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/90 backdrop-blur-sm flex flex-col items-center justify-center p-3 sm:p-6 anim-fade-in"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      {/* Top toolbar */}
      <div
        className="absolute top-3 inset-x-3 sm:top-4 sm:inset-x-4 z-10 flex items-center justify-between pointer-events-none"
        dir="rtl"
      >
        <div
          className="flex items-center gap-1.5 pointer-events-auto bg-black/55 backdrop-blur-md border border-white/15 rounded-2xl p-1"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => setScale((s) => Math.min(3, +(s + 0.5).toFixed(2)))}
            disabled={scale >= 3}
            className="p-2 rounded-xl text-white/90 hover:bg-white/15 disabled:opacity-40 transition-colors cursor-pointer"
            title="بزرگ‌تر"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <span className="text-[11px] font-bold text-white/90 px-1.5 tabular-nums" dir="ltr">
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setScale((s) => Math.max(1, +(s - 0.5).toFixed(2)))}
            disabled={scale <= 1}
            className="p-2 rounded-xl text-white/90 hover:bg-white/15 disabled:opacity-40 transition-colors cursor-pointer"
            title="کوچک‌تر"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          {scale > 1 && (
            <button
              type="button"
              onClick={() => setScale(1)}
              className="p-2 rounded-xl text-white/90 hover:bg-white/15 transition-colors cursor-pointer"
              title="بازنشانی اندازه"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
          <a
            href={src}
            download
            onClick={(e) => e.stopPropagation()}
            className="p-2 rounded-xl text-white/90 hover:bg-white/15 transition-colors"
            title="دانلود تصویر"
          >
            <Download className="w-4 h-4" />
          </a>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="pointer-events-auto p-2.5 rounded-2xl bg-black/55 backdrop-blur-md border border-white/15 text-white hover:bg-white/20 transition-colors cursor-pointer"
          title="بستن (Esc)"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable zoom container */}
      <div
        className="w-full h-full flex items-center justify-center overflow-auto"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            e.stopPropagation();
            onClose();
          }
        }}
      >
        <img
          src={src}
          alt={alt}
          onClick={toggleZoom}
          draggable={false}
          style={{
            transform: `scale(${scale})`,
            transformOrigin: 'center center',
          }}
          className={`max-w-full max-h-[86vh] object-contain rounded-2xl shadow-2xl transition-transform duration-200 select-none ${
            scale > 1 ? 'cursor-zoom-out' : 'cursor-zoom-in'
          }`}
        />
      </div>
    </div>
  );
};
