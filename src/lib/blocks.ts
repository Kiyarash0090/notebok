import { CheckCircle2, Info, Lightbulb, LucideIcon, OctagonX, TriangleAlert } from 'lucide-react';
import { BranchConnectorStyle, BranchData, BranchNode, CalloutTone, ChecklistItem, Note, NoteAttachment, NoteBlock, TableCell, TableData } from '../types';
import { isHeicFile } from './media';

let counter = 0;
export const uid = (prefix: string) => {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}`;
};

export const createBranchNode = (
  text = '',
  overrides: Partial<BranchNode> = {}
): BranchNode => ({
  id: uid('br'),
  text,
  ...overrides,
});

export type BranchPresetKind = 'tree-2' | 'tree-3' | 'tree-nested' | 'brace-3' | 'brace-4';

export const createBranchData = (
  preset: BranchPresetKind | BranchConnectorStyle = 'lines'
): BranchData => {
  if (preset === 'brace' || preset === 'brace-3') {
    return {
      dir: 'rtl',
      root: createBranchNode('عنوان', {
        style: 'brace',
        children: [
          createBranchNode('مورد ۱'),
          createBranchNode('مورد ۲'),
          createBranchNode('مورد ۳'),
        ],
      }),
    };
  }
  if (preset === 'brace-4') {
    return {
      dir: 'rtl',
      root: createBranchNode('عنوان', {
        style: 'brace',
        children: [
          createBranchNode('۱'),
          createBranchNode('۲'),
          createBranchNode('۳'),
          createBranchNode('۴'),
        ],
      }),
    };
  }
  if (preset === 'tree-2') {
    return {
      dir: 'rtl',
      root: createBranchNode('عنوان', {
        style: 'lines',
        children: [createBranchNode('شاخه ۱'), createBranchNode('شاخه ۲')],
      }),
    };
  }
  if (preset === 'tree-nested') {
    return {
      dir: 'rtl',
      root: createBranchNode('موضوع', {
        style: 'lines',
        children: [
          createBranchNode('شاخه ۱', {
            style: 'lines',
            children: [createBranchNode('زیرشاخه ۱'), createBranchNode('زیرشاخه ۲')],
          }),
          createBranchNode('شاخه ۲', {
            style: 'lines',
            children: [createBranchNode('زیرشاخه ۱'), createBranchNode('زیرشاخه ۲')],
          }),
          createBranchNode('شاخه ۳', { hasLine: true }),
        ],
      }),
    };
  }
  return {
    dir: 'rtl',
    root: createBranchNode('عنوان', {
      style: 'lines',
      children: [
        createBranchNode('شاخه ۱'),
        createBranchNode('شاخه ۲'),
        createBranchNode('شاخه ۳'),
      ],
    }),
  };
};

export const flattenBranchTexts = (node?: BranchNode): string[] => {
  if (!node) return [];
  const out = [stripLineDirTags(node.text)];
  for (const child of node.children || []) {
    out.push(...flattenBranchTexts(child));
  }
  return out;
};

export const createBlock = (type: NoteBlock['type'], overrides: Partial<NoteBlock> = {}): NoteBlock => {
  const block: NoteBlock = { id: uid('blk'), type, text: '' };
  if (type === 'heading') block.level = 2;
  if (type === 'callout') block.tone = 'info';
  if (type === 'code') block.language = 'text';
  if (type === 'media') block.width = 100;
  if (type === 'checklist') block.items = [{ id: uid('chk'), text: '', done: false }];
  if (type === 'table') block.table = createTableData(3, 3);
  if (type === 'mediaGallery') block.gallery = { items: [] };
  if (type === 'branch') block.branch = createBranchData('lines');
  return { ...block, ...overrides };
};

export const createChecklistItem = (text = ''): ChecklistItem => ({ id: uid('chk'), text, done: false });

export const tableCell = (text = ''): TableCell => ({ text, color: '' });

export const createTableData = (rows = 3, cols = 3): TableData => ({
  rows,
  cols,
  cells: Array.from({ length: rows * cols }, () => tableCell()),
  header: false,
});

// Resize keeping existing values aligned to their original grid position.
export const reshapeTableData = (data: TableData, newRows: number, newCols: number): TableData => {
  newRows = Math.max(1, Math.min(50, Math.floor(newRows)));
  newCols = Math.max(1, Math.min(20, Math.floor(newCols)));
  const cells: TableCell[] = [];
  for (let r = 0; r < newRows; r++) {
    for (let c = 0; c < newCols; c++) {
      const old = r < data.rows && c < data.cols ? data.cells[r * data.cols + c] : undefined;
      cells.push(old ? { ...old } : tableCell());
    }
  }
  return { rows: newRows, cols: newCols, cells, header: data.header };
};

const MEDIA_LINE = /^(!|🎬|🎙️|📄)\[(.*?)\]\((.+?)\)$/;

// Legacy notes stored everything as one markdown-ish string. Convert once so the
// editor and viewer only ever deal with blocks.
export const parseLegacyContent = (content: string, attachments: NoteAttachment[] = []): NoteBlock[] => {
  const blocks: NoteBlock[] = [];
  const byUrl = new Map(attachments.map((a) => [a.url.replace(/\|\d+px$/, ''), a]));
  let paragraph: string[] = [];

  const flush = () => {
    const text = paragraph.join('\n').trim();
    if (text) blocks.push(createBlock('paragraph', { text }));
    paragraph = [];
  };

  for (const rawLine of (content || '').split('\n')) {
    const line = rawLine.trim();

    const media = line.match(MEDIA_LINE);
    if (media) {
      flush();
      const marker = media[1];
      const caption = media[2] || '';
      const url = media[3].replace(/\|\d+px$/, '');
      let known = byUrl.get(url);
      if (!known) {
        const isImage = marker === '!' || url.startsWith('data:image') || /\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(url);
        const isVideoData = marker === '🎬' || url.startsWith('data:video');
        const isAudio =
          !isVideoData &&
          (marker === '🎙️' ||
            url.startsWith('data:audio') ||
            /\.(mp3|wav|ogg|m4a|weba|aac|opus)(\?.*)?$/i.test(url) ||
            /voice[-_][^/]*\.webm(\?.*)?$/i.test(url));
        const isVideo = isVideoData || (!isAudio && /\.(mp4|webm|mov|mkv)(\?.*)?$/i.test(url));
        known = {
          id: uid('att'),
          name: caption || (isAudio ? 'ویس ضبط‌شده' : isVideo ? 'ویدیو' : isImage ? 'تصویر' : 'فایل پیوست'),
          type: isAudio ? 'audio' : isVideo ? 'video' : isImage ? 'image' : 'document',
          mimeType: isAudio ? 'audio/webm' : '',
          size: 0,
          url,
          position: 'bottom',
          createdAt: new Date().toISOString(),
        };
        attachments.push(known);
        byUrl.set(url, known);
      }
      blocks.push(createBlock('media', { attachmentId: known.id, text: url, caption }));
      continue;
    }

    if (/^\$\$[\s\S]*\$\$$/.test(line)) {
      flush();
      blocks.push(createBlock('math', { text: line.replace(/^\$\$|\$\$$/g, '').trim() }));
      continue;
    }

    if (/^#{1,3}\s/.test(line)) {
      flush();
      const level = (line.match(/^#+/)?.[0].length || 2) as 1 | 2 | 3;
      blocks.push(createBlock('heading', { level, text: line.replace(/^#{1,3}\s*/, '') }));
      continue;
    }

    if (/^>\s?/.test(line)) {
      flush();
      blocks.push(createBlock('quote', { text: line.replace(/^>\s?/, '') }));
      continue;
    }

    if (/^(-{3,}|_{3,}|\*{3,})$/.test(line)) {
      flush();
      blocks.push(createBlock('divider'));
      continue;
    }

    if (line === '') {
      flush();
      continue;
    }

    paragraph.push(rawLine);
  }
  flush();

  return blocks;
};

// Merges adjacent paragraph blocks into a single unified text block so notes
// never fragment plain text into separate blocks.
export const unifyParagraphBlocks = (blocks: NoteBlock[], allowEmpty = false): NoteBlock[] => {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    return allowEmpty ? [] : [createBlock('paragraph')];
  }
  const result: NoteBlock[] = [];
  for (const b of blocks) {
    const prev = result[result.length - 1];
    if (b.type === 'paragraph' && prev && prev.type === 'paragraph' && !b.inRow && !prev.inRow) {
      const aText = prev.text || '';
      const bText = b.text || '';
      if (!aText && !bText) continue;
      if (!aText) {
        prev.text = bText;
      } else if (bText) {
        const sep = aText.endsWith('\n') || bText.startsWith('\n') ? '\n' : '\n\n';
        prev.text = `${aText}${sep}${bText}`;
      }
      continue;
    }
    result.push({ ...b });
  }
  if (result.length === 0) {
    return allowEmpty ? [] : [createBlock('paragraph')];
  }
  return result;
};

// Guarantees a note has a usable block list, migrating old records on the fly.
export const ensureBlocks = (note: Note): NoteBlock[] => {
  if (Array.isArray(note.blocks) && note.blocks.length > 0) {
    return unifyParagraphBlocks(note.blocks, true);
  }

  if (!note.attachments) {
    note.attachments = [];
  }
  const blocks = parseLegacyContent(note.content || '', note.attachments);

  const referenced = new Set(blocks.filter((b) => b.type === 'media').map((b) => b.attachmentId));
  for (const att of note.attachments || []) {
    if (!referenced.has(att.id)) {
      const media = createBlock('media', { attachmentId: att.id, text: att.url, caption: att.name });
      if (att.position === 'top') blocks.unshift(media);
      else blocks.push(media);
    }
  }

  if (Array.isArray(note.checklists) && note.checklists.length > 0) {
    blocks.push(createBlock('checklist', { items: note.checklists }));
  }

  return unifyParagraphBlocks(blocks, true);
};

// Same as ensureBlocks but never returns an empty list — the editor always needs
// at least one block to put the caret in.
export const ensureEditableBlocks = (note: Note): NoteBlock[] => {
  return unifyParagraphBlocks(ensureBlocks(note), false);
};

const LINE_DIR_STRIP_RE = /^<div\s+dir="(?:rtl|ltr)">([\s\S]*)<\/div>$/i;

export const stripLineDirTags = (text: string): string => {
  if (!text || !text.includes('<div')) return text;
  return text
    .split('\n')
    .map((line) => {
      const m = line.match(LINE_DIR_STRIP_RE);
      return m ? m[1] : line;
    })
    .join('\n');
};

// Plain-text mirror kept on note.content so server-side search keeps working.
// Empty blocks contribute nothing, so placeholder markers never pollute search.
export const blocksToPlainText = (blocks: NoteBlock[]): string =>
  blocks
    .map((block) => {
      switch (block.type) {
        case 'divider':
          return '';
        case 'media':
          return block.caption || '';
        case 'checklist':
          return (block.items || [])
            .filter((item) => stripLineDirTags(item.text).trim() !== '')
            .map((item) => `${item.done ? '[x]' : '[ ]'} ${stripLineDirTags(item.text)}`)
            .join('\n');
        case 'math':
          return block.text.trim() ? `$$${block.text}$$` : '';
        case 'table':
          return (block.table?.cells || [])
            .filter((c) => c.text.trim() !== '')
            .map((c) => c.text.trim())
            .join(' | ');
        case 'mediaGallery':
          return (block.gallery?.items || [])
            .map((it) => it.caption || '')
            .filter((c) => c.trim() !== '')
            .join(' ');
        case 'branch':
          return flattenBranchTexts(block.branch?.root)
            .map((t) => t.trim())
            .filter(Boolean)
            .join(' — ');
        default:
          return stripLineDirTags(block.text);
      }
    })
    .filter((line) => line.trim() !== '')
    .join('\n\n');

export const countBlockWords = (blocks: NoteBlock[]): number => {
  const text = blocks
    .map((b) =>
      b.type === 'checklist'
        ? (b.items || []).map((i) => stripLineDirTags(i.text)).join(' ')
        : b.type === 'branch'
        ? flattenBranchTexts(b.branch?.root).join(' ')
        : stripLineDirTags(b.text)
    )
    .join(' ');
  return text.trim().split(/\s+/).filter(Boolean).length;
};

// Drops the placeholder blocks the editor leaves behind so they aren't persisted.
export const pruneEmptyBlocks = (blocks: NoteBlock[]): NoteBlock[] =>
  blocks
    .map((block) =>
      block.type === 'checklist'
        ? { ...block, items: (block.items || []).filter((item) => stripLineDirTags(item.text).trim() !== '') }
        : block
    )
    .filter((block) => {
      if (block.type === 'divider') return true;
      if (block.type === 'media') return Boolean(block.attachmentId);
      if (block.type === 'checklist') return (block.items || []).length > 0;
      if (block.type === 'table') return (block.table?.cells || []).some((c) => c.text.trim() !== '');
      if (block.type === 'mediaGallery') return (block.gallery?.items || []).length > 0;
      if (block.type === 'branch') return Boolean(block.branch?.root);
      return stripLineDirTags(block.text).trim() !== '';
    });

// Attachments actually referenced by media blocks, so removing a block drops its file too.
export const usedAttachments = (blocks: NoteBlock[], attachments: NoteAttachment[]): NoteAttachment[] => {
  const ids = new Set(blocks.filter((b) => b.type === 'media' && b.attachmentId).map((b) => b.attachmentId));
  return attachments.filter((a) => ids.has(a.id));
};

export function resolveMediaAttachment(
  block: NoteBlock,
  attachmentMap: Map<string, NoteAttachment>
): NoteAttachment | undefined {
  if (block.type !== 'media') return undefined;
  const found = block.attachmentId ? attachmentMap.get(block.attachmentId) : undefined;
  if (found) {
    const lowerMime = (found.mimeType || '').toLowerCase();
    const lowerName = (found.name || '').toLowerCase();
    if (
      found.type !== 'audio' &&
      (lowerMime.startsWith('audio/') ||
        lowerName.endsWith('.weba') ||
        (/^voice[-_]/.test(lowerName) && lowerName.endsWith('.webm')))
    ) {
      return { ...found, type: 'audio' };
    }
    return found;
  }
  if (block.text) {
    const isImage =
      block.text.startsWith('data:image') || /\.(png|jpe?g|gif|webp|svg|heic|heif)(\?.*)?$/i.test(block.text);
    const isVideoData = block.text.startsWith('data:video');
    const isAudio =
      !isVideoData &&
      (block.text.startsWith('data:audio') ||
        /\.(mp3|wav|ogg|m4a|weba|aac|opus)(\?.*)?$/i.test(block.text) ||
        /voice[-_][^/]*\.webm(\?.*)?$/i.test(block.text));
    const isVideo = isVideoData || (!isAudio && /\.(mp4|webm|mov|mkv)(\?.*)?$/i.test(block.text));
    return {
      id: block.attachmentId || block.id,
      name: block.caption || (isAudio ? 'ویس ضبط‌شده' : isVideo ? 'ویدیو' : isImage ? 'تصویر' : 'رسانه'),
      type: isAudio ? 'audio' : isVideo ? 'video' : isImage ? 'image' : 'document',
      mimeType: isAudio ? 'audio/webm' : '',
      size: 0,
      url: block.text,
      createdAt: new Date().toISOString(),
    };
  }
  return undefined;
}

export function isImageMediaBlock(
  block: NoteBlock,
  attachmentMap: Map<string, NoteAttachment>
): boolean {
  if (block.type !== 'media') return false;
  const att = resolveMediaAttachment(block, attachmentMap);
  if (!att) return false;
  return att.type === 'image' || (att.type === 'document' && isHeicFile(att));
}

export function isResizableMediaBlock(
  block: NoteBlock,
  attachmentMap: Map<string, NoteAttachment>
): boolean {
  if (block.type !== 'media') return false;
  return Boolean(resolveMediaAttachment(block, attachmentMap));
}

export type BlockRenderGroup =
  | { kind: 'single'; block: NoteBlock }
  | { kind: 'mediaRow'; blocks: NoteBlock[] };

// Groups consecutive media blocks (images, audio, video, documents) and any
// adjacent `inRow` text blocks into horizontal wrap rows so text or other media
// can be placed beside shrunk media blocks.
export function groupBlocksForRender(
  blocks: NoteBlock[],
  attachments: NoteAttachment[] = []
): BlockRenderGroup[] {
  const attachmentMap = new Map(attachments.map((a) => [a.id, a]));
  const groups: BlockRenderGroup[] = [];
  let pendingInRow: NoteBlock[] = [];

  const flushPending = () => {
    for (const b of pendingInRow) {
      groups.push({ kind: 'single', block: b });
    }
    pendingInRow = [];
  };

  for (const block of blocks) {
    if (isResizableMediaBlock(block, attachmentMap)) {
      const prev = groups[groups.length - 1];
      if (prev && prev.kind === 'mediaRow' && !block.newRow) {
        if (pendingInRow.length === 0) {
          prev.blocks.push(block);
        } else if (!pendingInRow[0]?.newRow) {
          prev.blocks.push(...pendingInRow, block);
          pendingInRow = [];
        } else {
          groups.push({ kind: 'mediaRow', blocks: [...pendingInRow, block] });
          pendingInRow = [];
        }
      } else {
        groups.push({ kind: 'mediaRow', blocks: [...pendingInRow, block] });
        pendingInRow = [];
      }
    } else if (block.inRow) {
      const prev = groups[groups.length - 1];
      if (prev && prev.kind === 'mediaRow' && !block.newRow && pendingInRow.length === 0) {
        prev.blocks.push(block);
      } else {
        pendingInRow.push(block);
      }
    } else {
      flushPending();
      groups.push({ kind: 'single', block });
    }
  }

  flushPending();
  return groups;
}

// Clears orphaned `inRow` flags on blocks that no longer share a row with any media block.
export function sanitizeInRowBlocks(
  blocks: NoteBlock[],
  attachments: NoteAttachment[] = []
): NoteBlock[] {
  const groups = groupBlocksForRender(blocks, attachments);
  const orphanIds = new Set<string>();
  for (const g of groups) {
    if (g.kind === 'single' && g.block.inRow) {
      orphanIds.add(g.block.id);
    }
  }
  if (orphanIds.size === 0) return blocks;
  return blocks.map((b) =>
    orphanIds.has(b.id) ? { ...b, inRow: undefined } : b
  );
}

export const BLOCK_LABELS: Record<NoteBlock['type'], string> = {
  paragraph: 'متن',
  heading: 'تیتر',
  quote: 'نقل قول',
  callout: 'کادر تأکید',
  code: 'کد',
  math: 'فرمول ریاضی',
  divider: 'جداکننده',
  media: 'رسانه',
  checklist: 'چک‌لیست',
  table: 'جدول',
  mediaGallery: 'گالری رسانه',
  branch: 'نمودار شاخه‌ای / آکولاد',
};

export const CALLOUT_STYLES: Record<CalloutTone, { label: string; icon: LucideIcon; light: string; dark: string; text: string }> = {
  info: {
    label: 'توضیح',
    icon: Info,
    light: 'bg-[#E3EDF2] border-[#A8CBD9]',
    dark: 'dark:bg-[#1E2B33] dark:border-[#344B57]',
    text: 'text-[#194459] dark:text-[#CBE6F3]',
  },
  success: {
    label: 'درست',
    icon: CheckCircle2,
    light: 'bg-[#E3F2E7] border-[#A3D6B0]',
    dark: 'dark:bg-[#1C2E22] dark:border-[#2C4D37]',
    text: 'text-[#164D29] dark:text-[#BCEAD0]',
  },
  warning: {
    label: 'هشدار',
    icon: TriangleAlert,
    light: 'bg-[#FAF2DE] border-[#E8D497]',
    dark: 'dark:bg-[#332A18] dark:border-[#574728]',
    text: 'text-[#684C07] dark:text-[#FFE394]',
  },
  danger: {
    label: 'خطر',
    icon: OctagonX,
    light: 'bg-[#FCEAE8] border-[#E8A5A0]',
    dark: 'dark:bg-[#3B2526] dark:border-[#5E3638]',
    text: 'text-[#872325] dark:text-[#FFBDB0]',
  },
  tip: {
    label: 'نکته طلایی',
    icon: Lightbulb,
    light: 'bg-[#EDF5E0] border-[#B9DC92]',
    dark: 'dark:bg-[#232F1A] dark:border-[#3D522C]',
    text: 'text-[#2D550A] dark:text-[#DCF0C4]',
  },
};
