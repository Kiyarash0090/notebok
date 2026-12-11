import { NoteAttachment } from '../types';
import { api, UploadProgressInfo } from '../services/api';

export const MEDIA_ACCEPT = 'image/*,.heic,.heif,video/*,audio/*,.pdf,.doc,.docx,.txt,.xls,.xlsx,.zip';

export function isHeicFile(file: { name?: string; type?: string; mimeType?: string; url?: string }): boolean {
  const mime = (file.mimeType || file.type || '').toLowerCase();
  const target = (file.name || file.url || '').split('?')[0].split('#')[0].toLowerCase();
  return /heic|heif/.test(mime) || /\.(heic|heif)$/.test(target);
}

export interface BatchUploadProgress {
  currentFileIndex: number;
  totalFiles: number;
  currentFileName: string;
  currentFilePercent: number;
  currentFileLoaded: number;
  currentFileSize: number;
  overallPercent: number;
  stage: 'reading' | 'uploading' | 'processing' | 'done' | 'error';
}

// Opens a file picker and resolves with the chosen files (one or many).
export function pickMediaFiles(multiple: boolean): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = multiple;
    input.onchange = () => resolve(Array.from(input.files || []));
    input.click();
  });
}

function probeMediaDuration(file: File): Promise<number | undefined> {
  if (!file.type.startsWith('audio') && !file.type.startsWith('video')) {
    return Promise.resolve(undefined);
  }
  return new Promise<number | undefined>((resolve) => {
    const objUrl = URL.createObjectURL(file);
    const el = document.createElement(file.type.startsWith('video') ? 'video' : 'audio');
    el.preload = 'metadata';
    let finished = false;
    const finish = (val: number | undefined) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      el.onloadedmetadata = null;
      el.onerror = null;
      el.removeAttribute('src');
      URL.revokeObjectURL(objUrl);
      resolve(val);
    };
    const timer = setTimeout(() => finish(undefined), 1500);
    el.onloadedmetadata = () => finish(Number.isFinite(el.duration) ? el.duration : undefined);
    el.onerror = () => finish(undefined);
    el.src = objUrl;
  });
}

// Uploads a list of files concurrently (up to 3 at a time), recovering media duration for audio/video with progress tracking.
export async function uploadMediaFiles(
  files: File[],
  onProgress?: (progress: BatchUploadProgress) => void,
  signal?: AbortSignal,
  onFileUploaded?: (uploaded: NoteAttachment, index: number) => void
): Promise<NoteAttachment[]> {
  const totalFiles = files.length;
  if (!totalFiles) return [];

  const out: NoteAttachment[] = new Array(totalFiles);
  const totalBytes = files.reduce((acc, f) => acc + (f.size || 1), 0);
  const loadedByIndex = new Array<number>(totalFiles).fill(0);
  const stageByIndex = new Array<UploadProgressInfo['stage']>(totalFiles).fill('uploading');
  let completedCount = 0;
  let nextIndex = 0;

  const emitProgress = (activeIdx: number, singleInfo: UploadProgressInfo) => {
    const sumLoaded = loadedByIndex.reduce((acc, v) => acc + v, 0);
    const overallPct = Math.min(100, Math.round((sumLoaded / totalBytes) * 100));
    const fileSize = files[activeIdx]?.size || 1;
    const overallStage: BatchUploadProgress['stage'] =
      completedCount === totalFiles
        ? 'done'
        : stageByIndex.some((s) => s === 'uploading')
        ? 'uploading'
        : singleInfo.stage;

    onProgress?.({
      currentFileIndex: Math.min(totalFiles, completedCount + 1),
      totalFiles,
      currentFileName: files[activeIdx]?.name || '',
      currentFilePercent: singleInfo.percent,
      currentFileLoaded: singleInfo.loadedBytes,
      currentFileSize: fileSize,
      overallPercent: overallPct,
      stage: overallStage,
    });
  };

  const workerCount = Math.min(3, totalFiles);
  const workers = Array.from({ length: workerCount }, async () => {
    while (true) {
      if (signal?.aborted) {
        throw new DOMException('آپلود توسط کاربر لغو شد', 'AbortError');
      }
      const idx = nextIndex++;
      if (idx >= totalFiles) break;

      const file = files[idx];
      const fileSize = file.size || 1;
      const duration = await probeMediaDuration(file);

      const uploaded = await api.uploadFile(
        file,
        duration,
        (singleInfo: UploadProgressInfo) => {
          loadedByIndex[idx] = singleInfo.stage === 'done' ? fileSize : Math.min(fileSize, singleInfo.loadedBytes);
          stageByIndex[idx] = singleInfo.stage;
          emitProgress(idx, singleInfo);
        },
        signal
      );

      loadedByIndex[idx] = fileSize;
      stageByIndex[idx] = 'done';
      completedCount += 1;
      out[idx] = uploaded;
      onFileUploaded?.(uploaded, idx);
    }
  });

  await Promise.all(workers);

  const lastFile = files[files.length - 1];
  onProgress?.({
    currentFileIndex: totalFiles,
    totalFiles,
    currentFileName: lastFile.name,
    currentFilePercent: 100,
    currentFileLoaded: lastFile.size,
    currentFileSize: lastFile.size,
    overallPercent: 100,
    stage: 'done',
  });

  return out;
}

