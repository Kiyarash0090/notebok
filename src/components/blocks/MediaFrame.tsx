import React, { useState } from 'react';
import {
  Download,
  ExternalLink,
  FileText,
  FileSpreadsheet,
  Presentation,
  Maximize2,
  Pause,
  Play,
  Eye,
} from 'lucide-react';
import { NoteAttachment } from '../../types';
import { VideoPlayer } from './VideoPlayer';
import { AudioPlayer } from './AudioPlayer';
import { useDocumentViewer } from '../../context/DocumentViewerContext';
import { isOfficeFile, isViewableDocument, getDocumentBadgeInfo } from '../../lib/fileViewerUtils';
import { isHeicFile } from '../../lib/media';


interface MediaFrameProps {
  attachment: NoteAttachment;
  caption?: string;
  width?: number;
  onZoom?: (url: string) => void;
  compact?: boolean;
  editable?: boolean;
  fillContainer?: boolean;
}

const formatSize = (bytes: number) => {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} بایت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} کیلوبایت`;
  return `${(bytes / 1024 / 1024).toFixed(1)} مگابایت`;
};

const formatDuration = (sec?: number) => {
  if (!sec || !Number.isFinite(sec)) return '';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};

const getDocumentInfo = (attachment: NoteAttachment) => {
  const name = (attachment.name || '').toLowerCase();
  if (name.endsWith('.docx') || name.endsWith('.doc')) {
    return {
      label: 'سند Word',
      icon: FileText,
      iconBg: 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300',
    };
  }
  if (name.endsWith('.pptx') || name.endsWith('.ppt')) {
    return {
      label: 'ارائه PowerPoint',
      icon: Presentation,
      iconBg: 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300',
    };
  }
  if (name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.csv')) {
    return {
      label: 'کاربرگ Excel',
      icon: FileSpreadsheet,
      iconBg: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300',
    };
  }
  if (name.endsWith('.pdf')) {
    return {
      label: 'فایل PDF',
      icon: FileText,
      iconBg: 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300',
    };
  }
  if (name.endsWith('.txt') || name.endsWith('.md') || name.endsWith('.rtf') || name.endsWith('.json')) {
    return {
      label: 'فایل متنی',
      icon: FileText,
      iconBg: 'bg-[#FAF2DE] dark:bg-[#332A18] text-[#8B6814] dark:text-[#FFE086]',
    };
  }
  return {
    label: 'فایل ضمیمه',
    icon: FileText,
    iconBg: 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300',
  };
};

export const MediaFrame: React.FC<MediaFrameProps> = ({
  attachment,
  caption,
  width = 100,
  onZoom,
  compact = false,
  fillContainer = false,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const { openDocument } = useDocumentViewer();

  const toggleAudio = () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      el.play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const displayUrl = attachment.localPreviewUrl || attachment.url;
  const lowerMime = (attachment.mimeType || '').toLowerCase();
  const lowerName = (attachment.name || '').toLowerCase();
  const effectiveType =
    attachment.type !== 'audio' &&
    (lowerMime.startsWith('audio/') ||
      lowerName.endsWith('.weba') ||
      (/^voice[-_]/.test(lowerName) && lowerName.endsWith('.webm')))
      ? 'audio'
      : attachment.type;
  const isImageAttachment =
    effectiveType === 'image' || (effectiveType === 'document' && isHeicFile(attachment));

  const body = () => {
    if (isImageAttachment) {
      if (!displayUrl) {
        return (
          <div className="flex flex-col items-center justify-center gap-2 py-10 px-4 rounded-2xl border border-[#E1E4D5] dark:border-[#43493E] bg-[#F5F6EE] dark:bg-[#1C1C17] text-xs text-[#5E6258] dark:text-[#8F9285]">
            <div className="w-7 h-7 rounded-full border-2 border-[#4A6D22]/30 border-t-[#4A6D22] dark:border-[#D0E8B2]/30 dark:border-t-[#D0E8B2] animate-spin" />
            <span>در حال پردازش و آماده‌سازی تصویر...</span>
          </div>
        );
      }
      return (
        <div className="group/media relative overflow-hidden rounded-2xl border border-[#E1E4D5] dark:border-[#43493E] bg-black/5 dark:bg-white/5">
          <img
            src={displayUrl}
            alt={caption || attachment.name}
            onClick={
              onZoom && !compact
                ? (e) => {
                    e.stopPropagation();
                    onZoom(displayUrl);
                  }
                : undefined
            }
            className={`w-full h-auto block select-none ${
              compact ? 'max-h-44 object-cover object-center' : ''
            } ${onZoom && !compact ? 'cursor-zoom-in' : ''}`}
            loading="lazy"
            draggable={false}
          />
          {onZoom && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onZoom(displayUrl);
              }}
              className="absolute top-2 left-2 p-1.5 rounded-xl bg-black/55 hover:bg-black/75 text-white opacity-85 sm:opacity-0 sm:group-hover/media:opacity-100 focus-visible:opacity-100 transition-opacity backdrop-blur-xs cursor-pointer"
              title="نمایش در اندازه کامل"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      );
    }

    if (effectiveType === 'video') {
      return (
        <VideoPlayer
          src={displayUrl}
          initialMuted={compact}
          compact={compact}
        />
      );
    }

    if (effectiveType === 'audio') {
      return (
        <AudioPlayer
          src={displayUrl}
          title={caption || attachment.name}
          duration={attachment.duration}
          compact={compact}
        />
      );
    }

    // All Documents (Word, PowerPoint, Excel, PDF, TXT, etc.): Clean, minimal file card
    const docInfo = getDocumentInfo(attachment);
    const DocIcon = docInfo.icon;

    return (
      <div
        className={`@container flex flex-col @[320px]:flex-row @[320px]:items-center justify-between gap-2.5 @[320px]:gap-3 rounded-2xl bg-white dark:bg-[#1C1C17] border border-[#E1E4D5] dark:border-[#43493E] transition-all hover:border-[#D0E8B2] dark:hover:border-[#3D522C] group/doc ${
          compact ? 'p-2' : 'p-3'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div
            className={`${
              compact ? 'w-8 h-8 rounded-xl' : 'w-9 h-9 @[320px]:w-10 @[320px]:h-10 rounded-xl @[320px]:rounded-2xl'
            } shrink-0 ${docInfo.iconBg} flex items-center justify-center transition-transform group-hover/doc:scale-105`}
          >
            <DocIcon className={compact ? 'w-4 h-4' : 'w-4 h-4 @[320px]:w-5 @[320px]:h-5'} />
          </div>
          <div className="min-w-0 flex-1">
            <div
              className={`font-bold truncate text-[#1A1C16] dark:text-[#E2E3DC] ${
                compact ? 'text-[11px]' : 'text-xs @[320px]:text-sm'
              }`}
              title={attachment.name}
            >
              {attachment.name}
            </div>
            <div
              className={`text-[#5E6258] dark:text-[#8F9285] ${
                compact ? 'text-[9px]' : 'text-[10px] @[320px]:text-xs'
              } flex items-center gap-1.5 flex-wrap`}
            >
              <span>{docInfo.label}</span>
              {attachment.size ? (
                <>
                  <span>•</span>
                  <span>{formatSize(attachment.size)}</span>
                </>
              ) : null}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div
          className="flex items-center justify-end gap-1.5 @[320px]:gap-2 shrink-0 pt-2 @[320px]:pt-0 border-t @[320px]:border-t-0 border-[#E1E4D5]/50 dark:border-[#43493E]/50 flex-wrap"
          onClick={(e) => e.stopPropagation()}
        >
          {/* If non-office viewable file (PDF, TXT, CODE, MD), show Open viewer button */}
          {!isOfficeFile(attachment.name) && isViewableDocument(attachment.name) && (
            <button
              type="button"
              onClick={() => openDocument(attachment)}
              onPointerDown={(e) => e.stopPropagation()}
              className={`flex items-center justify-center gap-1.5 font-bold bg-[#4A6D22] text-white hover:bg-[#3B571B] active:scale-95 transition-all shadow-2xs cursor-pointer ${
                compact
                  ? 'px-2.5 py-1.5 rounded-xl text-[11px]'
                  : 'px-3 py-1.5 rounded-xl text-[11px]'
              }`}
              title="مشاهده در پلیر اختصاصی برنامه"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>مشاهده</span>
            </button>
          )}

          {/* Direct Download button */}
          <a
            href={attachment.url}
            download={attachment.name}
            onPointerDown={(e) => e.stopPropagation()}
            className={`flex items-center justify-center gap-1.5 font-bold bg-white dark:bg-[#2E3128] hover:bg-[#D0E8B2] hover:text-[#1A3700] active:scale-95 border border-[#E1E4D5] dark:border-[#43493E] text-[#4A6D22] dark:text-[#D0E8B2] transition-all shadow-2xs ${
              compact
                ? 'px-2.5 py-1.5 rounded-xl text-[11px]'
                : 'px-3 py-1.5 rounded-xl text-[11px]'
            }`}
            title="دانلود مستقیم فایل"
          >
            <Download className="w-3.5 h-3.5" />
            <span>دانلود</span>
          </a>
        </div>
      </div>
    );
  };

  return (
    <figure
      className={fillContainer ? 'w-full my-0' : compact ? 'my-0.5 mx-auto' : 'my-1 mx-auto'}
      style={fillContainer ? undefined : { width: `${Math.min(100, Math.max(15, width))}%` }}
    >
      {body()}
      {caption && caption.trim() !== '' ? (
        <figcaption
          className={`${
            compact ? 'mt-0.5' : 'mt-1.5'
          } text-center text-[11px] text-[#5E6258] dark:text-[#8F9285]`}
        >
          {caption}
        </figcaption>
      ) : null}
    </figure>
  );
};
