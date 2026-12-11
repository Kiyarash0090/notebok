import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ImagePlus,
  Loader2,
  RefreshCw,
  ScanText,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { api, apiFetch } from '../../services/api';
import { isHeicFile } from '../../lib/media';
import { useBackButton } from '../../lib/useBackButton';

type OcrMode = 'exact' | 'structured' | 'latex';

interface ImageToTextModalProps {
  isOpen: boolean;
  initialImageUrl?: string | null;
  initialImageName?: string | null;
  onClose: () => void;
  onInsertText: (text: string) => void;
}

const MODE_OPTIONS: { id: OcrMode; label: string; desc: string }[] = [
  { id: 'exact', label: 'متن دقیق', desc: 'استخراج عین متن تصویر' },
  { id: 'structured', label: 'ساختار جزوه', desc: 'پاراگراف و لیست مرتب' },
  { id: 'latex', label: 'همراه فرمول', desc: 'تبدیل فرمول به LaTeX' },
];

const MAX_OCR_DIMENSION = 2048;
const SMALL_IMAGE_BYTES = 900 * 1024;
const MAX_FALLBACK_BYTES = 18 * 1024 * 1024;

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('خطا در خواندن فایل تصویر'));
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBlob(dataUrl: string): Blob {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) {
    throw new Error('فرمت تصویر نامعتبر است.');
  }
  const header = dataUrl.slice(0, commaIdx);
  const base64 = dataUrl.slice(commaIdx + 1);
  const mimeMatch = header.match(/data:([^;]+)/i);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

/**
 * Downscales large images before previewing or sending to OCR so Chromium never
 * decodes huge multi-megabyte data URIs or serializes giant JSON payloads.
 */
async function optimizeImageForOcr(blob: Blob): Promise<Blob> {
  const isNativeWebImage =
    blob.type === 'image/png' || blob.type === 'image/jpeg' || blob.type === 'image/webp';

  let bitmap: ImageBitmap | null = null;
  let fallbackUrl: string | null = null;

  try {
    let width = 0;
    let height = 0;
    let drawSource: CanvasImageSource | null = null;

    if (typeof createImageBitmap === 'function') {
      bitmap = await createImageBitmap(blob);
      width = bitmap.width;
      height = bitmap.height;
      drawSource = bitmap;
    } else {
      fallbackUrl = URL.createObjectURL(blob);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('امکان پردازش تصویر وجود ندارد'));
        el.src = fallbackUrl!;
      });
      width = img.naturalWidth || img.width;
      height = img.naturalHeight || img.height;
      drawSource = img;
    }

    if (!width || !height || !drawSource) {
      return blob;
    }

    if (isNativeWebImage && blob.size <= SMALL_IMAGE_BYTES && Math.max(width, height) <= MAX_OCR_DIMENSION) {
      return blob;
    }

    const scale = Math.min(1, MAX_OCR_DIMENSION / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    try {
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return blob;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(drawSource, 0, 0, targetW, targetH);

      const compressed = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((out) => resolve(out), 'image/jpeg', 0.88)
      );
      if (compressed && compressed.size > 0) {
        return compressed;
      }
      return blob;
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  } catch {
    return blob;
  } finally {
    if (bitmap && typeof bitmap.close === 'function') {
      bitmap.close();
    }
    if (fallbackUrl) {
      URL.revokeObjectURL(fallbackUrl);
    }
  }
}

export const ImageToTextModal: React.FC<ImageToTextModalProps> = ({
  isOpen,
  initialImageUrl,
  initialImageName,
  onClose,
  onInsertText,
}) => {
  const [imageBlob, setImageBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string>('');
  const [mode, setMode] = useState<OcrMode>('exact');
  const [extractedText, setExtractedText] = useState('');
  const [isLoadingImage, setIsLoadingImage] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const extractAbortRef = useRef<AbortController | null>(null);

  useBackButton(isOpen, onClose, 'editor-image-to-text');

  const replacePreviewBlob = useCallback((nextBlob: Blob | null) => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    if (!nextBlob) {
      setImageBlob(null);
      setPreviewUrl(null);
      return;
    }
    const objUrl = URL.createObjectURL(nextBlob);
    previewUrlRef.current = objUrl;
    setImageBlob(nextBlob);
    setPreviewUrl(objUrl);
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
      if (extractAbortRef.current) {
        extractAbortRef.current.abort();
        extractAbortRef.current = null;
      }
    };
  }, []);

  // Reset or preload initial image when modal opens
  useEffect(() => {
    if (!isOpen) {
      if (extractAbortRef.current) {
        extractAbortRef.current.abort();
        extractAbortRef.current = null;
      }
      replacePreviewBlob(null);
      setImageName('');
      setExtractedText('');
      setError(null);
      setCopied(false);
      setIsLoadingImage(false);
      setIsExtracting(false);
      return;
    }

    if (initialImageUrl) {
      let cancelled = false;
      setImageName(initialImageName || 'تصویر جزوه');
      setExtractedText('');
      setError(null);
      setIsLoadingImage(true);

      const loadInitial = async () => {
        try {
          let rawBlob: Blob;
          if (initialImageUrl.startsWith('data:image/')) {
            rawBlob = dataUrlToBlob(initialImageUrl);
          } else {
            const res = await apiFetch(initialImageUrl);
            if (!res.ok) throw new Error('دریافت تصویر ناموفق بود.');
            rawBlob = await res.blob();
          }
          const optimized = await optimizeImageForOcr(rawBlob);
          if (!cancelled) {
            replacePreviewBlob(optimized);
          }
        } catch (err: any) {
          if (!cancelled) {
            setError(err?.message || 'خطا در بارگذاری تصویر');
          }
        } finally {
          if (!cancelled) {
            setIsLoadingImage(false);
          }
        }
      };

      loadInitial();
      return () => {
        cancelled = true;
      };
    }
  }, [isOpen, initialImageUrl, initialImageName, replacePreviewBlob]);

  const loadFile = useCallback(
    async (file: File) => {
      const isImageExt = /\.(png|jpe?g|webp|gif|heic|heif|bmp)$/i.test(file.name || '');
      if (!file.type.startsWith('image/') && !isImageExt) {
        setError('لطفاً فقط فایل تصویری (PNG، JPG، WEBP...) انتخاب کنید.');
        return;
      }
      if (file.size > 25 * 1024 * 1024) {
        setError('حجم تصویر نباید بیشتر از ۲۵ مگابایت باشد.');
        return;
      }
      setError(null);
      setExtractedText('');
      setImageName(file.name || 'تصویر');
      setIsLoadingImage(true);
      try {
        const sourceBlob = isHeicFile(file) ? await api.convertHeicToJpegBlob(file) : file;
        const optimized = await optimizeImageForOcr(sourceBlob);
        if (optimized.size > MAX_FALLBACK_BYTES) {
          setError('حجم این تصویر پس از بهینه‌سازی هم بیش از حد مجاز است.');
          return;
        }
        replacePreviewBlob(optimized);
      } catch (err: any) {
        setError(err?.message || 'خطا در خواندن تصویر');
      } finally {
        setIsLoadingImage(false);
      }
    },
    [replacePreviewBlob]
  );

  const handlePaste = useCallback(
    (e: React.ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) {
            e.preventDefault();
            loadFile(file);
            return;
          }
        }
      }
    },
    [loadFile]
  );

  const handleExtract = async () => {
    if (!imageBlob || isExtracting) return;
    if (extractAbortRef.current) {
      extractAbortRef.current.abort();
    }
    const controller = new AbortController();
    extractAbortRef.current = controller;

    setIsExtracting(true);
    setError(null);
    try {
      const dataUrl = await blobToDataUrl(imageBlob);
      if (controller.signal.aborted) return;
      const text = await api.imageToText({ dataUrl, mode }, controller.signal);
      if (controller.signal.aborted) return;
      setExtractedText(text);
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      setError(err?.message || 'خطا در تبدیل تصویر به متن.');
    } finally {
      if (extractAbortRef.current === controller) {
        extractAbortRef.current = null;
        setIsExtracting(false);
      }
    }
  };

  const handleCopy = async () => {
    if (!extractedText.trim()) return;
    try {
      await navigator.clipboard.writeText(extractedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('کپی خودکار انجام نشد؛ می‌توانید متن را دستی کپی کنید.');
    }
  };

  const handleInsert = () => {
    const clean = extractedText.trim();
    if (!clean) return;
    onInsertText(clean);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/55 flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
      onPaste={handlePaste}
    >
      <div
        className="w-full max-w-xl max-h-[92vh] flex flex-col rounded-3xl bg-[#FAF9F5] dark:bg-[#1C1C17] border border-[#E1E4D5] dark:border-[#43493E] shadow-2xl overflow-hidden"
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-[#E1E4D5] dark:border-[#43493E]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#D0E8B2] dark:bg-[#324B10] text-[#1A3700] dark:text-[#D0E8B2] flex items-center justify-center">
              <ScanText className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-extrabold text-[#1A1C16] dark:text-[#E2E3DC]">
                تبدیل تصویر به متن
              </h3>
              <p className="text-[10px] text-[#5E6258] dark:text-[#8F9285]">
                استخراج خودکار متن فارسی، انگلیسی و فرمول‌ها از عکس
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-[#5E6258] dark:text-[#8F9285] flex items-center justify-center"
            title="بستن"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.heic,.heif"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) loadFile(f);
              e.target.value = '';
            }}
          />

          {/* Image picker / preview */}
          {isLoadingImage ? (
            <div className="py-10 rounded-2xl border border-[#E1E4D5] dark:border-[#43493E] bg-white/60 dark:bg-[#12140E]/60 flex flex-col items-center justify-center gap-2 text-xs text-[#5E6258] dark:text-[#8F9285]">
              <Loader2 className="w-6 h-6 animate-spin text-[#4A6D22] dark:text-[#D0E8B2]" />
              <span>در حال آماده‌سازی تصویر...</span>
            </div>
          ) : !previewUrl ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) loadFile(f);
              }}
              className={`py-8 px-4 rounded-2xl border-2 border-dashed cursor-pointer transition-colors flex flex-col items-center justify-center gap-2 text-center ${
                isDragging
                  ? 'border-[#4A6D22] bg-[#EDF5E0] dark:bg-[#232F1A]'
                  : 'border-[#D5DAC8] dark:border-[#43493E] hover:border-[#4A6D22] bg-white/60 dark:bg-[#12140E]/60'
              }`}
            >
              <div className="w-11 h-11 rounded-2xl bg-[#EDF5E0] dark:bg-[#232F1A] text-[#4A6D22] dark:text-[#D0E8B2] flex items-center justify-center">
                <Upload className="w-5 h-5" />
              </div>
              <div className="text-xs font-bold text-[#1A1C16] dark:text-[#E2E3DC]">
                انتخاب یا کشیدن تصویر جزوه، کتاب یا تخته
              </div>
              <div className="text-[10px] text-[#5E6258] dark:text-[#8F9285]">
                همچنین می‌توانید تصویر را مستقیم با Ctrl+V اینجا بچسبانید
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E1E4D5] dark:border-[#43493E] bg-white dark:bg-[#12140E] p-2.5 space-y-2">
              <div className="relative rounded-xl overflow-hidden bg-black/5 dark:bg-white/5 flex items-center justify-center max-h-52">
                <img
                  src={previewUrl}
                  alt={imageName || 'تصویر انتخاب‌شده'}
                  decoding="async"
                  className="max-h-52 w-auto object-contain mx-auto"
                />
              </div>
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-[11px] font-medium text-[#5E6258] dark:text-[#8F9285] truncate">
                  {imageName || 'تصویر انتخاب‌شده'}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-[#4A6D22] dark:text-[#D0E8B2] hover:bg-[#EDF5E0] dark:hover:bg-[#232F1A] transition-colors"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    تغییر تصویر
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      replacePreviewBlob(null);
                      setImageName('');
                      setExtractedText('');
                      setError(null);
                    }}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-[#A64D3B] hover:bg-[#A64D3B]/10 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    حذف
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Extraction Mode */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold text-[#5E6258] dark:text-[#8F9285]">
              حالت استخراج متن
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {MODE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMode(opt.id)}
                  className={`p-2 rounded-xl border text-right transition-colors cursor-pointer ${
                    mode === opt.id
                      ? 'bg-[#D0E8B2]/70 dark:bg-[#324B10]/80 border-[#4A6D22] dark:border-[#D0E8B2] text-[#1A3700] dark:text-[#D0E8B2]'
                      : 'bg-[#EDEEEB] dark:bg-[#12140E] border-transparent text-[#1A1C16] dark:text-[#E2E3DC] hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  <div className="text-[11px] font-bold">{opt.label}</div>
                  <div className="text-[9px] opacity-75 mt-0.5 truncate">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Extract Trigger */}
          <button
            type="button"
            disabled={!imageBlob || isLoadingImage || isExtracting}
            onClick={handleExtract}
            className="w-full py-2.5 px-4 rounded-2xl bg-[#4A6D22] hover:bg-[#3d5a1c] text-white text-xs font-bold shadow-sm disabled:opacity-45 disabled:pointer-events-none transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            {isExtracting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>در حال خواندن و استخراج متن...</span>
              </>
            ) : extractedText ? (
              <>
                <RefreshCw className="w-4 h-4" />
                <span>استخراج مجدد متن</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>تبدیل تصویر به متن با هوش مصنوعی</span>
              </>
            )}
          </button>

          {/* Error banner */}
          {error && (
            <div className="p-3 rounded-2xl bg-[#FDECEC] dark:bg-[#3A1E1B] border border-[#F5B7B1] dark:border-[#7A352E] text-xs text-[#8E2A20] dark:text-[#FFBDB0] leading-relaxed">
              {error}
            </div>
          )}

          {/* Extracted Text Result */}
          {extractedText && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#4A6D22] dark:text-[#D0E8B2]">
                  متن استخراج‌شده (قابل ویرایش پیش از درج)
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#EDEEEB] dark:bg-[#12140E] hover:bg-black/5 dark:hover:bg-white/10 text-[10px] font-bold text-[#1A1C16] dark:text-[#E2E3DC] transition-colors"
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3 text-[#4A6D22] dark:text-[#D0E8B2]" />
                      کپی شد
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      کپی متن
                    </>
                  )}
                </button>
              </div>
              <textarea
                dir="auto"
                data-native-undo="true"
                value={extractedText}
                onChange={(e) => setExtractedText(e.target.value)}
                rows={7}
                className="w-full p-3 rounded-2xl bg-white dark:bg-[#12140E] border border-[#E1E4D5] dark:border-[#43493E] focus:border-[#4A6D22] dark:focus:border-[#D0E8B2] text-xs sm:text-sm text-[#1A1C16] dark:text-[#E2E3DC] leading-relaxed outline-none resize-y"
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 flex items-center justify-end gap-2 px-4 py-3 border-t border-[#E1E4D5] dark:border-[#43493E] bg-[#FAF9F5] dark:bg-[#1C1C17]">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl text-xs font-bold text-[#5E6258] dark:text-[#8F9285] hover:bg-black/5 dark:hover:bg-white/10"
          >
            بستن
          </button>
          {extractedText.trim() && (
            <button
              type="button"
              onClick={handleInsert}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#4A6D22] hover:bg-[#3d5a1c] text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              درج در متن جزوه
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
