import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, ImagePlus, LayoutGrid, Maximize2, RefreshCw, ScanText, Trash2 } from 'lucide-react';
import { MediaGalleryItem, NoteAttachment } from '../../types';
import { MediaFrame } from '../blocks/MediaFrame';
import { GalleryFrame } from '../blocks/GalleryFrame';
import { isHeicFile } from '../../lib/media';

interface MediaGalleryEditorProps {
  items: MediaGalleryItem[];
  attachments: NoteAttachment[];
  onUpdateItems: (items: MediaGalleryItem[]) => void;
  onAdd: () => void;
  onReplace: (index: number) => void;
  onRemoveItem: (index: number) => void;
  onZoom: (url: string) => void;
  onExtractImageText?: (url: string, name?: string) => void;
  onSplitToImages?: () => void;
  active: boolean;
}

export const MediaGalleryEditor: React.FC<MediaGalleryEditorProps> = ({
  items,
  attachments,
  onUpdateItems,
  onAdd,
  onReplace,
  onRemoveItem,
  onZoom,
  onExtractImageText,
  onSplitToImages,
  active,
}) => {
  const [index, setIndex] = useState(0);
  const cur = items.length ? Math.min(index, items.length - 1) : 0;
  const item = items[cur];
  const currentAttachment = item ? attachments.find((a) => a.id === item.attachmentId) : undefined;

  const setItem = (idx: number, patch: Partial<MediaGalleryItem>) =>
    onUpdateItems(items.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  const remove = () => {
    onRemoveItem(cur);
    setIndex(0);
  };
  const prevItem = () => setIndex((cur - 1 + items.length) % items.length);
  const nextItem = () => setIndex((cur + 1) % items.length);

  const controlBtn =
    'flex items-center gap-1 px-1.5 py-0.5 rounded-lg text-[10px] font-bold text-[#5E6258] dark:text-[#8F9285] hover:bg-[#E8ECE0] dark:hover:bg-[#23261F] transition-colors';

  const renderItem = (it: MediaGalleryItem, att: NoteAttachment) => {
    const mediaUrl = att.localPreviewUrl || att.url;
    const isImg = att.type === 'image' || (att.type === 'document' && isHeicFile(att));
    if (isImg) {
      if (!mediaUrl) {
        return (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-xs text-[#5E6258] dark:text-[#8F9285]">
            <div className="w-7 h-7 rounded-full border-2 border-[#4A6D22]/30 border-t-[#4A6D22] dark:border-[#D0E8B2]/30 dark:border-t-[#D0E8B2] animate-spin" />
            <span>در حال آماده‌سازی تصویر...</span>
          </div>
        );
      }
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          <img
            src={mediaUrl}
            alt=""
            onClick={(e) => {
              e.stopPropagation();
              onZoom(mediaUrl);
            }}
            className="max-w-full max-h-full object-contain mx-auto block select-none cursor-zoom-in"
          />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onZoom(mediaUrl);
            }}
            className="absolute top-2 left-2 z-10 p-1.5 rounded-xl bg-black/55 hover:bg-black/75 text-white shadow-md backdrop-blur-xs transition-colors cursor-pointer"
            title="نمایش در اندازه کامل"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      );
    }
    if (att.type === 'video')
      return <video src={mediaUrl} controls preload="metadata" className="max-w-full max-h-full object-contain mx-auto block" />;
    return <MediaFrame attachment={att} editable />;
  };

  return (
    <div className="space-y-2">
      {items.length ? (
        <GalleryFrame items={items} attachments={attachments} index={index} onChange={setIndex} renderItem={renderItem} />
      ) : (
        <button
          type="button"
          onClick={onAdd}
          className="w-full py-6 rounded-2xl border-2 border-dashed border-[#D0E8B2] dark:border-[#3D522C] text-[#4A6D22] dark:text-[#D0E8B2] hover:bg-[#EDF5E0] dark:hover:bg-[#232F1A] text-xs font-bold flex items-center justify-center gap-2"
        >
          <ImagePlus className="w-4 h-4" />
          افزودن رسانه به گالری
        </button>
      )}

      {/* Caption + counter */}
      {item && (
        <div className="flex items-center justify-between">
          <input
            value={item.caption || ''}
            onChange={(e) => setItem(cur, { caption: e.target.value })}
            placeholder="کپشن این رسانه..."
            className="flex-1 min-w-0 bg-transparent outline-none text-xs text-[#1A1C16] dark:text-[#E2E3DC] placeholder:text-[#8F9285] border-b border-[#E1E4D5] dark:border-[#43493E] py-1"
          />
          <span className="text-[10px] text-[#8F9285] tabular-nums shrink-0 mr-2" dir="ltr">
            {cur + 1} / {items.length}
          </span>
        </div>
      )}

      {/* Controls */}
      {active && (
        <div className="flex flex-wrap items-center gap-1">
          <button type="button" className={controlBtn} onClick={onAdd}>
            <ImagePlus className="w-3.5 h-3.5" />
            افزودن
          </button>
          {item && (
            <>
              <button type="button" className={controlBtn} onClick={() => onReplace(cur)} title="جایگزینی رسانه">
                <RefreshCw className="w-3.5 h-3.5" />
                جایگزینی
              </button>
              {onExtractImageText && currentAttachment && (currentAttachment.type === 'image' || isHeicFile(currentAttachment)) && (
                <button
                  type="button"
                  className={`${controlBtn} !text-[#4A6D22] dark:!text-[#D0E8B2]`}
                  onClick={() => onExtractImageText(currentAttachment.url, currentAttachment.name)}
                  title="استخراج متن از این تصویر با هوش مصنوعی"
                >
                  <ScanText className="w-3.5 h-3.5" />
                  استخراج متن
                </button>
              )}
              <button type="button" dir="ltr" className={controlBtn} onClick={prevItem} title="رسانه قبلی">
                <ChevronLeft className="w-3.5 h-3.5" />
                قبلی
              </button>
              <button type="button" dir="ltr" className={controlBtn} onClick={nextItem} title="رسانه بعدی">
                بعدی
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button type="button" className={`${controlBtn} hover:!text-[#A64D3B]`} onClick={remove} title="حذف رسانه">
                <Trash2 className="w-3.5 h-3.5" />
                حذف
              </button>
              {onSplitToImages && (
                <button
                  type="button"
                  className={`${controlBtn} !text-[#4A6D22] dark:!text-[#D0E8B2]`}
                  onClick={onSplitToImages}
                  title="تبدیل به تصاویر تکی با قابلیت تغییر اندازه و جابجایی کنار هم"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  تبدیل به تصاویر قابل تغییر اندازه
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
