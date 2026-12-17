import React, { useRef, useState } from 'react';
import { Maximize2, Move, Trash2 } from 'lucide-react';
import { NoteAttachment, NoteBlock } from '../../types';
import { MediaFrame } from '../blocks/MediaFrame';
import { isHeicFile } from '../../lib/media';
import { useSuppressNativeKeyboard } from './EditorKeyboardContext';

interface EditableMediaBlockProps {
  block: NoteBlock;
  attachment?: NoteAttachment;
  active: boolean;
  isDragging: boolean;
  isAloneInRow: boolean;
  onActivate: () => void;
  onUpdate: (blockId: string, patch: Partial<NoteBlock>) => void;
  onDelete: (blockId: string) => void;
  onPickMedia: (blockId: string) => void;
  onZoomImage: (url: string) => void;
  onExtractImageText?: (url: string, name?: string, blockId?: string) => void;
  onStartDragFromHandle?: (blockId: string, previewUrl: string, e: React.PointerEvent) => void;
  onImagePointerDown?: (
    blockId: string,
    previewUrl: string,
    onTapZoom: () => void,
    e: React.PointerEvent
  ) => void;
}

export const EditableMediaBlock: React.FC<EditableMediaBlockProps> = ({
  block,
  attachment,
  active,
  isDragging,
  isAloneInRow,
  onActivate,
  onUpdate,
  onDelete,
  onPickMedia,
  onZoomImage,
  onExtractImageText,
  onStartDragFromHandle,
  onImagePointerDown,
}) => {
  const [resizingWidth, setResizingWidth] = useState<number | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const suppressNativeKeyboard = useSuppressNativeKeyboard();

  if (!attachment) {
    return (
      <div className="relative">
        <button
          type="button"
          onClick={() => onPickMedia(block.id)}
          className="w-full py-6 rounded-2xl border-2 border-dashed border-[#E1E4D5] dark:border-[#43493E] hover:border-[#4A6D22] text-xs text-[#8F9285] flex flex-col items-center gap-1.5 transition-colors cursor-pointer"
        >
          <span>انتخاب تصویر یا ویدیو</span>
        </button>
        <div className="absolute top-2 left-2">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              onDelete(block.id);
            }}
            className="w-6 h-6 rounded-lg bg-[#FAF9F5]/90 dark:bg-[#1C1C17]/90 border border-[#E1E4D5]/80 dark:border-[#43493E]/80 text-[#8F9285] hover:text-[#A64D3B] flex items-center justify-center transition-colors shadow-2xs cursor-pointer"
            title="حذف"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  const isImage = attachment.type === 'image' || (attachment.type === 'document' && isHeicFile(attachment));
  const displayUrl = attachment.localPreviewUrl || attachment.url;

  const startCornerResize = (corner: 'left' | 'right', e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    onActivate();

    const frameEl = frameRef.current;
    const rowEl = frameEl?.closest('[data-media-row="true"]') as HTMLElement | null;
    const containerWidth = Math.max(120, rowEl?.clientWidth || frameEl?.parentElement?.clientWidth || 320);
    const startPct = Math.min(100, Math.max(15, block.width || 100));
    const startPx = (startPct / 100) * containerWidth;
    const startX = e.clientX;
    const pointerId = e.pointerId;
    const isCenteredAlone = isAloneInRow && (!block.align || block.align === 'center');

    setResizingWidth(startPct);

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const outwardDx = corner === 'left' ? startX - ev.clientX : ev.clientX - startX;
      const deltaPx = isCenteredAlone ? outwardDx * 2 : outwardDx;
      const nextPct = Math.round(Math.min(100, Math.max(15, ((startPx + deltaPx) / containerWidth) * 100)));
      setResizingWidth(nextPct);
      onUpdate(block.id, { width: nextPct });
    };

    const onTouchPrevent = (ev: TouchEvent) => {
      if (ev.cancelable) ev.preventDefault();
    };

    const stop = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      setResizingWidth(null);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      window.removeEventListener('touchmove', onTouchPrevent);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    window.addEventListener('touchmove', onTouchPrevent, { passive: false });
  };

  if (isImage) {
    const shownPct = resizingWidth ?? Math.min(100, Math.max(15, block.width || 100));

    return (
      <div
        ref={frameRef}
        className={`relative space-y-1 transition-opacity ${isDragging ? 'opacity-35' : ''}`}
      >
        {!displayUrl ? (
          <div className="flex flex-col items-center justify-center gap-2 py-10 px-4 rounded-2xl border border-[#E1E4D5] dark:border-[#43493E] bg-[#F5F6EE] dark:bg-[#1C1C17] text-xs text-[#5E6258] dark:text-[#8F9285]">
            <div className="w-7 h-7 rounded-full border-2 border-[#4A6D22]/30 border-t-[#4A6D22] dark:border-[#D0E8B2]/30 dark:border-t-[#D0E8B2] animate-spin" />
            <span>در حال پردازش و آماده‌سازی تصویر...</span>
          </div>
        ) : (
          <div
            onContextMenu={(e) => e.preventDefault()}
            className={`group/media relative rounded-2xl overflow-hidden border transition-all bg-black/5 dark:bg-white/5 ${
              active || resizingWidth !== null
                ? 'border-[#4A6D22] dark:border-[#D0E8B2] ring-2 ring-[#4A6D22]/25 dark:ring-[#D0E8B2]/25 shadow-sm'
                : 'border-[#E1E4D5] dark:border-[#43493E]'
            }`}
          >
            <img
              src={displayUrl}
              alt={block.caption || attachment.name}
              draggable={false}
              onPointerDown={(e) => {
                onActivate();
                if (onImagePointerDown) {
                  onImagePointerDown(block.id, displayUrl, () => onZoomImage(displayUrl), e);
                }
              }}
              className="w-full h-auto block select-none cursor-zoom-in"
              loading="lazy"
            />

            {/* Top-right: Drag handle (touch-none for immediate finger dragging) */}
            {onStartDragFromHandle && (
              <button
                type="button"
                data-drag-handle="true"
                onPointerDown={(e) => {
                  onActivate();
                  onStartDragFromHandle(block.id, displayUrl, e);
                }}
                onClick={(e) => e.stopPropagation()}
                className={`touch-none select-none absolute top-1.5 right-1.5 z-10 flex items-center gap-1 px-2 py-1 rounded-xl bg-black/55 hover:bg-black/75 active:bg-[#4A6D22] text-white backdrop-blur-xs shadow-sm transition-opacity cursor-grab active:cursor-grabbing ${
                  active ? 'opacity-100' : 'opacity-85 sm:opacity-0 sm:group-hover/media:opacity-100'
                }`}
                title="برای جابجایی و قرارگیری کنار عکس‌های دیگر بکشید"
              >
                <Move className="w-3.5 h-3.5" />
                <span className="text-[10px] font-bold hidden sm:inline">جابجایی</span>
              </button>
            )}

            {/* Top-left: Zoom + size badge */}
            <div className="absolute top-1.5 left-1.5 z-10 flex items-center gap-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onActivate();
                }}
                className={`px-1.5 py-0.5 rounded-lg bg-black/55 hover:bg-black/75 text-white text-[10px] font-bold tabular-nums backdrop-blur-xs transition-opacity cursor-pointer ${
                  active || resizingWidth !== null
                    ? 'opacity-100'
                    : 'opacity-80 sm:opacity-0 sm:group-hover/media:opacity-100'
                }`}
                dir="ltr"
                title="تنظیمات اندازه تصویر"
              >
                {shownPct}%
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onZoomImage(displayUrl);
                }}
                className={`p-1.5 rounded-xl bg-black/55 hover:bg-black/75 text-white backdrop-blur-xs transition-opacity cursor-pointer ${
                  active ? 'opacity-100' : 'opacity-85 sm:opacity-0 sm:group-hover/media:opacity-100'
                }`}
                title="نمایش در اندازه کامل"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Live width overlay while dragging corner */}
            {resizingWidth !== null && (
              <div
                className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20"
                dir="ltr"
              >
                <span className="px-3 py-1 rounded-full bg-black/80 text-white text-xs font-extrabold tabular-nums shadow-lg">
                  {resizingWidth}%
                </span>
              </div>
            )}

            {/* Bottom-left resize handle */}
            <div
              role="slider"
              aria-label="تغییر اندازه تصویر از گوشه چپ"
              aria-valuemin={15}
              aria-valuemax={100}
              aria-valuenow={shownPct}
              onPointerDown={(e) => startCornerResize('left', e)}
              onClick={(e) => e.stopPropagation()}
              className={`touch-none select-none absolute bottom-0 left-0 z-10 w-9 h-9 flex items-end justify-start p-1.5 cursor-nesw-resize transition-opacity ${
                active || resizingWidth !== null
                  ? 'opacity-100'
                  : 'opacity-85 sm:opacity-0 sm:group-hover/media:opacity-100'
              }`}
              title="برای تغییر اندازه بکشید"
            >
              <span className="w-4 h-4 rounded-full bg-[#4A6D22] dark:bg-[#D0E8B2] border-2 border-white dark:border-[#12140E] shadow-md block" />
            </div>

            {/* Bottom-right resize handle */}
            <div
              role="slider"
              aria-label="تغییر اندازه تصویر از گوشه راست"
              aria-valuemin={15}
              aria-valuemax={100}
              aria-valuenow={shownPct}
              onPointerDown={(e) => startCornerResize('right', e)}
              onClick={(e) => e.stopPropagation()}
              className={`touch-none select-none absolute bottom-0 right-0 z-10 w-9 h-9 flex items-end justify-end p-1.5 cursor-nwse-resize transition-opacity ${
                active || resizingWidth !== null
                  ? 'opacity-100'
                  : 'opacity-85 sm:opacity-0 sm:group-hover/media:opacity-100'
              }`}
              title="برای تغییر اندازه بکشید"
            >
              <span className="w-4 h-4 rounded-full bg-[#4A6D22] dark:bg-[#D0E8B2] border-2 border-white dark:border-[#12140E] shadow-md block" />
            </div>
          </div>
        )}

        {/* Caption field right under the image */}
        <textarea
          value={block.caption || ''}
          inputMode={suppressNativeKeyboard ? 'none' : undefined}
          placeholder="توضیح زیر تصویر..."
          rows={Math.max(1, (block.caption || '').split('\n').length)}
          onFocus={onActivate}
          onChange={(e) => onUpdate(block.id, { caption: e.target.value })}
          onInput={(e) => {
            e.currentTarget.style.height = 'auto';
            e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
          }}
          ref={(el) => {
            if (el) {
              el.style.height = 'auto';
              el.style.height = `${el.scrollHeight}px`;
            }
          }}
          className="w-full text-center text-[11px] sm:text-xs text-[#5E6258] dark:text-[#8F9285] bg-transparent outline-none border-b border-transparent focus:border-[#4A6D22]/40 pb-0.5 resize-none overflow-hidden"
        />
      </div>
    );
  }

  // Non-image media (video, audio, document) — supports resizing, dragging, and side-by-side layout
  const shownPct = resizingWidth ?? Math.min(100, Math.max(15, block.width || 100));

  return (
    <div
      ref={frameRef}
      onPointerDownCapture={() => onActivate()}
      className={`relative space-y-1 transition-opacity ${isDragging ? 'opacity-35' : ''}`}
    >
      <div
        className={`group/media relative rounded-2xl transition-all ${
          active || resizingWidth !== null
            ? 'ring-2 ring-[#4A6D22]/45 dark:ring-[#D0E8B2]/45 shadow-sm'
            : ''
        }`}
      >
        <MediaFrame
          attachment={attachment}
          fillContainer
        />

        {/* Top-right floating Drag Handle (sits on border edge so player icons stay clear) */}
        {onStartDragFromHandle && (
          <button
            type="button"
            data-drag-handle="true"
            onPointerDown={(e) => {
              onActivate();
              onStartDragFromHandle(block.id, '', e);
            }}
            onClick={(e) => e.stopPropagation()}
            className={`touch-none select-none absolute -top-2.5 right-2 z-20 flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#4A6D22] dark:bg-[#D0E8B2] text-white dark:text-[#1A3700] shadow-md transition-opacity cursor-grab active:cursor-grabbing ${
              active ? 'opacity-100' : 'opacity-85 sm:opacity-0 sm:group-hover/media:opacity-100'
            }`}
            title="برای جابجایی و قرارگیری کنار متن یا فایل دیگر بکشید"
          >
            <Move className="w-3 h-3" />
            <span className="text-[10px] font-bold hidden sm:inline">جابجایی</span>
          </button>
        )}

        {/* Top-left floating % badge (sits on top edge so card controls remain unobstructed) */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onActivate();
          }}
          className={`absolute -top-2.5 left-2 z-20 px-2 py-0.5 rounded-full bg-[#1C1C17]/85 dark:bg-[#E2E3DC]/90 text-white dark:text-[#12140E] text-[10px] font-bold tabular-nums shadow-sm transition-opacity cursor-pointer ${
            active || resizingWidth !== null
              ? 'opacity-100'
              : 'opacity-80 sm:opacity-0 sm:group-hover/media:opacity-100'
          }`}
          dir="ltr"
          title="تنظیمات اندازه فایل"
        >
          {shownPct}%
        </button>

        {/* Live width overlay while dragging corner */}
        {resizingWidth !== null && (
          <div
            className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-black/20 backdrop-blur-[1px]"
            dir="ltr"
          >
            <span className="px-3 py-1 rounded-full bg-black/80 text-white text-xs font-extrabold tabular-nums shadow-lg">
              {resizingWidth}%
            </span>
          </div>
        )}

        {/* Bottom-left corner resize handle */}
        <div
          role="slider"
          aria-label="تغییر اندازه فایل از گوشه چپ"
          aria-valuemin={15}
          aria-valuemax={100}
          aria-valuenow={shownPct}
          onPointerDown={(e) => startCornerResize('left', e)}
          onClick={(e) => e.stopPropagation()}
          className={`touch-none select-none absolute -bottom-1.5 -left-1.5 z-20 w-8 h-8 flex items-end justify-start p-1 cursor-nesw-resize transition-opacity ${
            active || resizingWidth !== null
              ? 'opacity-100'
              : 'opacity-85 sm:opacity-0 sm:group-hover/media:opacity-100'
          }`}
          title="برای تغییر اندازه بکشید"
        >
          <span className="w-3.5 h-3.5 rounded-full bg-[#4A6D22] dark:bg-[#D0E8B2] border-2 border-white dark:border-[#12140E] shadow-md block" />
        </div>

        {/* Bottom-right corner resize handle */}
        <div
          role="slider"
          aria-label="تغییر اندازه فایل از گوشه راست"
          aria-valuemin={15}
          aria-valuemax={100}
          aria-valuenow={shownPct}
          onPointerDown={(e) => startCornerResize('right', e)}
          onClick={(e) => e.stopPropagation()}
          className={`touch-none select-none absolute -bottom-1.5 -right-1.5 z-20 w-8 h-8 flex items-end justify-end p-1 cursor-nwse-resize transition-opacity ${
            active || resizingWidth !== null
              ? 'opacity-100'
              : 'opacity-85 sm:opacity-0 sm:group-hover/media:opacity-100'
          }`}
          title="برای تغییر اندازه بکشید"
        >
          <span className="w-3.5 h-3.5 rounded-full bg-[#4A6D22] dark:bg-[#D0E8B2] border-2 border-white dark:border-[#12140E] shadow-md block" />
        </div>
      </div>

      {/* Caption */}
      <textarea
        value={block.caption || ''}
        inputMode={suppressNativeKeyboard ? 'none' : undefined}
        placeholder="توضیح زیر فایل (اختیاری)..."
        rows={Math.max(1, (block.caption || '').split('\n').length)}
        onFocus={onActivate}
        onChange={(e) => onUpdate(block.id, { caption: e.target.value })}
        onInput={(e) => {
          e.currentTarget.style.height = 'auto';
          e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
        }}
        ref={(el) => {
          if (el) {
            el.style.height = 'auto';
            el.style.height = `${el.scrollHeight}px`;
          }
        }}
        className="w-full text-center text-[11px] sm:text-xs text-[#5E6258] dark:text-[#8F9285] bg-transparent outline-none border-b border-transparent focus:border-[#4A6D22]/40 pb-0.5 resize-none overflow-hidden"
      />

      <div
        className={`flex items-center justify-center gap-3 transition-opacity ${
          active ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        } sm:group-hover/block:opacity-100 sm:group-hover/block:pointer-events-auto flex-wrap`}
      >
        <button
          type="button"
          onClick={() => onPickMedia(block.id)}
          className="text-[10px] font-bold text-[#4A6D22] dark:text-[#D0E8B2] hover:underline cursor-pointer"
        >
          تغییر فایل
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            onDelete(block.id);
          }}
          className="w-6 h-6 rounded-lg bg-[#FAF9F5]/90 dark:bg-[#1C1C17]/90 border border-[#E1E4D5]/80 dark:border-[#43493E]/80 text-[#8F9285] hover:text-[#A64D3B] flex items-center justify-center transition-colors shadow-2xs cursor-pointer"
          title="حذف فایل"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
