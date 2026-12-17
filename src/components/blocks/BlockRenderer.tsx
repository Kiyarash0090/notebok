import React, { useState } from 'react';
import { CheckSquare, ListChecks, Square } from 'lucide-react';
import { NoteAttachment, NoteBlock } from '../../types';
import { CALLOUT_STYLES, flattenBranchTexts, groupBlocksForRender, isImageMediaBlock, isResizableMediaBlock, resolveMediaAttachment } from '../../lib/blocks';
import { TABLE_COLOR_MAP } from '../../constants';
import { MathRenderer } from '../MathRenderer';
import { InlineText } from './InlineText';
import { MediaFrame } from './MediaFrame';
import { MediaGalleryRenderer } from './MediaGalleryRenderer';
import { BranchDiagram } from './BranchDiagram';
import { ImageLightbox } from './ImageLightbox';
import { useBackButton } from '../../lib/useBackButton';

export function blockMatchesQuery(block: NoteBlock, query: string): boolean {
  if (!query || !query.trim()) return false;
  const q = query.trim().toLowerCase();
  if (block.text && block.text.toLowerCase().includes(q)) return true;
  if (block.caption && block.caption.toLowerCase().includes(q)) return true;
  if (block.items && block.items.some((item) => item.text && item.text.toLowerCase().includes(q))) return true;
  if (block.table?.cells && block.table.cells.some((cell) => cell.text && cell.text.toLowerCase().includes(q))) return true;
  if (block.branch?.root && flattenBranchTexts(block.branch.root).some((t) => t.toLowerCase().includes(q))) return true;
  return false;
}

interface BlockRendererProps {
  blocks: NoteBlock[];
  attachments?: NoteAttachment[];
  clampHeight?: number;
  onToggleChecklistItem?: (blockId: string, itemId: string) => void;
  // Compact media rows — used on note cards so attachment files read as light
  // rows beside boxed sections like the checklist.
  compact?: boolean;
  isPrint?: boolean;
  searchQuery?: string;
  activeMatchBlockId?: string;
}

const PRINT_CALLOUT_STYLES: Record<
  string,
  {
    bg: string;
    border: string;
    iconColor: string;
    badgeBg: string;
    badgeText: string;
    badgeLabel: string;
  }
> = {
  tip: {
    bg: '#F2F9EA',
    border: '#7FA842',
    iconColor: '#2D550A',
    badgeBg: '#E2F0CE',
    badgeText: '#1E3A06',
    badgeLabel: 'نکته طلایی',
  },
  info: {
    bg: '#EDF5FA',
    border: '#60A5FA',
    iconColor: '#1E40AF',
    badgeBg: '#DBEAFE',
    badgeText: '#1E3A8A',
    badgeLabel: 'توضیح و نکته',
  },
  warning: {
    bg: '#FEF9E7',
    border: '#FBBF24',
    iconColor: '#B45309',
    badgeBg: '#FEF08A',
    badgeText: '#713F12',
    badgeLabel: 'هشدار و توجه',
  },
  danger: {
    bg: '#FEF2F2',
    border: '#F87171',
    iconColor: '#DC2626',
    badgeBg: '#FEE2E2',
    badgeText: '#991B1B',
    badgeLabel: 'نکته بسیار مهم / خطر',
  },
  success: {
    bg: '#F0FDF4',
    border: '#4ADE80',
    iconColor: '#16A34A',
    badgeBg: '#DCFCE7',
    badgeText: '#14532D',
    badgeLabel: 'نکته تأیید شده',
  },
};

const HEADING_CLASS: Record<number, string> = {
  1: 'text-base sm:text-lg font-extrabold',
  2: 'text-sm sm:text-base font-bold',
  3: 'text-xs sm:text-sm font-bold',
};

export const BlockRenderer: React.FC<BlockRendererProps> = ({
  blocks,
  attachments = [],
  clampHeight,
  onToggleChecklistItem,
  compact = false,
  isPrint = false,
  searchQuery,
  activeMatchBlockId,
}) => {
  const [zoomed, setZoomed] = useState<string | null>(null);
  useBackButton(!!zoomed, () => setZoomed(null), 'block-renderer-zoom');
  const attachmentMap = new Map(attachments.map((a) => [a.id, a]));
  const grouped = React.useMemo(() => groupBlocksForRender(blocks, attachments), [blocks, attachments]);

  const renderInnerContent = (block: NoteBlock) => {
    switch (block.type) {
        case 'heading': {
          const level = block.level || 2;
          return (
            <div className="block-wrapper relative">
              <div className={`${HEADING_CLASS[level]} ${isPrint ? 'text-[#1A1C16]' : 'text-[#1A1C16] dark:text-[#E2E3DC]'} pt-1 relative z-10`}>
                <InlineText text={block.text} isPrint={isPrint} highlightQuery={searchQuery} />
              </div>
            </div>
          );
        }

        case 'quote':
          return (
            <div className="block-wrapper relative">
              <blockquote
                className={`border-r-4 relative z-10 ${
                  isPrint
                    ? 'border-[#4A6D22] text-[#1A1C16] bg-[#F4F7EE] pr-3.5 py-2 font-medium rounded-l-xl'
                    : 'border-[#D0E8B2] dark:border-[#4A6D22] pr-3 py-0.5 text-[#3F4A35] dark:text-[#BCC2B2]'
                } text-xs sm:text-sm italic whitespace-pre-wrap`}
                style={
                  isPrint
                    ? {
                        borderColor: '#4A6D22',
                        backgroundColor: '#F4F7EE',
                        color: '#1A1C16',
                        WebkitPrintColorAdjust: 'exact',
                        printColorAdjust: 'exact',
                      }
                    : undefined
                }
              >
                <InlineText text={block.text} isPrint={isPrint} highlightQuery={searchQuery} />
              </blockquote>
            </div>
          );

        case 'callout': {
          const tone = block.tone || 'info';
          const style = CALLOUT_STYLES[tone] || CALLOUT_STYLES.info;
          const printStyle = PRINT_CALLOUT_STYLES[tone] || PRINT_CALLOUT_STYLES.tip;

          if (isPrint) {
            return (
              <div className="block-wrapper relative print-callout my-2">
                <div
                  className="flex gap-3 items-start p-3.5 rounded-2xl border relative z-10 text-xs sm:text-sm shadow-xs"
                  data-callout-box="true"
                  style={{
                    backgroundColor: printStyle.bg,
                    borderColor: printStyle.border,
                    borderWidth: '1.5px',
                    color: '#1A1C16',
                    WebkitPrintColorAdjust: 'exact',
                    printColorAdjust: 'exact',
                    pageBreakInside: 'avoid',
                    breakInside: 'avoid',
                  }}
                >
                  <div className="flex items-center gap-1.5 pt-0.5 shrink-0" data-print-icon="true">
                    <span
                      className="p-1.5 rounded-lg flex items-center justify-center"
                      style={{
                        backgroundColor: printStyle.badgeBg,
                        color: printStyle.iconColor,
                        WebkitPrintColorAdjust: 'exact',
                        printColorAdjust: 'exact',
                      }}
                    >
                      <style.icon className="w-4 h-4" style={{ color: printStyle.iconColor }} />
                    </span>
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div
                      className="text-[11px] font-bold tracking-tight inline-block px-1.5 py-0.5 rounded"
                      style={{
                        backgroundColor: printStyle.badgeBg,
                        color: printStyle.badgeText,
                        WebkitPrintColorAdjust: 'exact',
                        printColorAdjust: 'exact',
                      }}
                    >
                      {printStyle.badgeLabel}
                    </div>
                    <div
                      className="callout-text leading-relaxed whitespace-pre-wrap font-medium text-[#1A1C16]"
                      data-callout-text="true"
                      style={{
                        color: '#1A1C16',
                        WebkitPrintColorAdjust: 'exact',
                        printColorAdjust: 'exact',
                      }}
                    >
                      <InlineText text={block.text} isPrint={true} highlightQuery={searchQuery} />
                    </div>
                  </div>
                </div>
              </div>
            );
          }

          return (
            <div className="block-wrapper relative">
              <div
                className={`flex gap-2.5 items-start p-3 rounded-2xl border relative z-10 ${style.light} ${style.dark} text-xs sm:text-sm`}
              >
                <span className="flex items-center pt-0.5"><style.icon className="w-4 h-4" /></span>
                <div className={`min-w-0 flex-1 leading-relaxed whitespace-pre-wrap ${style.text}`}>
                  <InlineText text={block.text} isPrint={isPrint} highlightQuery={searchQuery} />
                </div>
              </div>
            </div>
          );
        }

        case 'code':
          return (
            <div className="block-wrapper relative">
              <pre
                dir="ltr"
                className={`p-3 rounded-2xl relative z-10 ${
                  isPrint
                    ? 'bg-[#F8FAFC] text-[#0F172A] border-[#CBD5E1]'
                    : 'bg-[#1C1C17] dark:bg-[#0F110C] text-[#E2E3DC] border-[#43493E]'
                } text-[11px] sm:text-xs overflow-x-auto border font-mono leading-relaxed print:bg-[#F8FAFC] print:text-[#0F172A] print:border-[#CBD5E1]`}
                style={
                  isPrint
                    ? {
                        backgroundColor: '#F8FAFC',
                        color: '#0F172A',
                        borderColor: '#CBD5E1',
                        WebkitPrintColorAdjust: 'exact',
                        printColorAdjust: 'exact',
                        pageBreakInside: 'avoid',
                        breakInside: 'avoid',
                      }
                    : undefined
                }
              >
                <code style={isPrint ? { color: '#0F172A', background: 'transparent' } : undefined}>
                  <InlineText text={block.text} isPrint={isPrint} highlightQuery={searchQuery} renderMath={false} />
                </code>
              </pre>
            </div>
          );

        case 'math':
          return (
            <div className="block-wrapper relative">
              <div className="py-1 overflow-x-auto text-center relative z-10" dir="ltr">
                <MathRenderer text={block.text.startsWith('$') || block.text.startsWith('\\') ? block.text : `$$${block.text}$$`} />
              </div>
            </div>
          );

        case 'divider':
          return (
            <div className="block-wrapper">
              <hr className="my-2 border-dashed border-[#E1E4D5] dark:border-[#43493E]" />
            </div>
          );

        case 'media': {
          const attachment = resolveMediaAttachment(block, attachmentMap);
          if (!attachment) return null;
          return (
            <div className="block-wrapper">
              <MediaFrame
                attachment={attachment}
                caption={block.caption}
                width={block.width}
                onZoom={attachment.type === 'image' ? setZoomed : undefined}
                compact={compact}
              />
            </div>
          );
        }

        case 'checklist': {
          const items = block.items || [];
          const done = items.filter((i) => i.done).length;
          const complete = items.length > 0 && done === items.length;
          return (
            <div className="block-wrapper space-y-2">
              <div
                className="p-3 rounded-2xl bg-[#F5F6EE] dark:bg-[#1C1C17] border border-[#E1E4D5] dark:border-[#43493E] space-y-1.5"
              >
                <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#5E6258] dark:text-[#8F9285]">
                  <ListChecks className="w-3.5 h-3.5" />
                  <span>چک‌لیست</span>
                  <span
                    dir="ltr"
                    className={`px-1.5 py-0.5 rounded-full transition-colors ${
                      complete
                        ? 'bg-[#4A6D22] text-white dark:bg-[#D0E8B2] dark:text-[#1A3700]'
                        : 'bg-[#EDEEEB] dark:bg-[#0F110C]'
                    }`}
                  >
                    {done}/{items.length}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#E1E4D5] dark:border-[#43493E] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#4A6D22] dark:bg-[#D0E8B2] transition-all"
                    style={{ width: items.length ? `${(done / items.length) * 100}%` : '0%' }}
                  />
                </div>
                {items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleChecklistItem?.(block.id, item.id);
                    }}
                    disabled={!onToggleChecklistItem}
                    className={`w-full flex items-start gap-2 text-right text-xs group/chk rounded-lg px-1 py-0.5 transition-colors ${
                      onToggleChecklistItem
                        ? 'cursor-pointer hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                        : 'disabled:cursor-default'
                    }`}
                  >
                    {item.done ? (
                      <CheckSquare
                        className="w-4 h-4 shrink-0 mt-0.5 text-[#4A6D22] dark:text-[#D0E8B2]"
                        style={isPrint ? { color: '#2D550A' } : undefined}
                      />
                    ) : (
                      <Square
                        className="w-4 h-4 shrink-0 mt-0.5 text-[#8F9285]"
                        style={isPrint ? { color: '#64748B' } : undefined}
                      />
                    )}
                    <span
                      className={`flex-1 min-w-0 ${
                        item.done
                          ? 'line-through text-[#64748B]'
                          : isPrint
                          ? 'text-[#1A1C16] font-medium'
                          : 'text-[#1A1C16] dark:text-[#E2E3DC] group-hover/chk:text-[#4A6D22] dark:group-hover/chk:text-[#D0E8B2]'
                      }`}
                      style={isPrint ? { color: item.done ? '#64748B' : '#1A1C16' } : undefined}
                    >
                      <InlineText text={item.text || '—'} isPrint={isPrint} highlightQuery={searchQuery} />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          );
        }

        case 'table': {
          const t = block.table;
          if (!t) return null;
          const cells = t.cells || [];
          return (
            <div className="block-wrapper space-y-2">
              <div className={`overflow-x-auto rounded-2xl border ${isPrint ? 'border-[#CBD5E1]' : 'border-[#E1E4D5] dark:border-[#43493E]'}`}>
                <table className="border-collapse w-full text-xs sm:text-sm">
                  <tbody>
                    {Array.from({ length: t.rows }, (_, r) => (
                      <tr key={r}>
                        {Array.from({ length: t.cols }, (_, c) => {
                          const cell = cells[r * t.cols + c] || { text: '', color: '' };
                          const color = TABLE_COLOR_MAP[cell.color || ''];
                          return (
                            <td
                              key={c}
                              className={`border ${isPrint ? 'border-[#CBD5E1] text-[#1A1C16]' : 'border-[#E1E4D5] dark:border-[#43493E]'} px-2 py-1.5 align-top ${
                                color ? `${color.light} ${isPrint ? '' : color.dark}` : ''
                              } ${t.header && r === 0 ? (isPrint ? 'bg-[#F1F5F9] font-bold text-[#0F172A]' : 'bg-black/[0.04] dark:bg-white/[0.06] font-bold') : ''}`}
                              style={isPrint ? { WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' } : undefined}
                            >
                              <InlineText text={cell.text} isPrint={isPrint} highlightQuery={searchQuery} />
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        case 'mediaGallery': {
          const g = block.gallery;
          if (!g || !g.items.length) return null;
          return (
            <div className="block-wrapper my-1">
              <MediaGalleryRenderer gallery={g} attachments={attachments} onZoom={setZoomed} />
            </div>
          );
        }

        case 'branch': {
          if (!block.branch?.root) return null;
          return (
            <div className="block-wrapper my-1">
              <BranchDiagram data={block.branch} editable={false} isPrint={isPrint} searchQuery={searchQuery} />
            </div>
          );
        }

        default:
          return (
            <div className="block-wrapper">
              <div
                className={`text-xs sm:text-sm leading-[1.9] ${
                  isPrint ? 'text-[#1A1C16]' : 'text-[#24292F] dark:text-[#D1D5DB]'
                } whitespace-pre-wrap`}
              >
                <InlineText text={block.text} isPrint={isPrint} highlightQuery={searchQuery} />
              </div>
            </div>
          );
    }
  };

  const renderBlock = (block: NoteBlock) => {
    const isMatched = Boolean(searchQuery && blockMatchesQuery(block, searchQuery));
    const isActiveMatch = Boolean(searchQuery && activeMatchBlockId === block.id);

    return (
      <div
        key={block.id}
        id={`preview-block-${block.id}`}
        className={`transition-all duration-200 rounded-2xl ${
          isActiveMatch
            ? 'ring-2 ring-[#4A6D22] bg-[#EDF5E0] dark:bg-[#232F1A] p-2 sm:p-3 shadow-md'
            : isMatched
            ? 'bg-[#F5F8F0]/70 dark:bg-[#1E2618]/50 p-1.5'
            : ''
        }`}
      >
        {renderInnerContent(block)}
      </div>
    );
  };

  const renderMediaRow = (rowBlocks: NoteBlock[]) => {
    const isSingleMedia = rowBlocks.length === 1 && isResizableMediaBlock(rowBlocks[0], attachmentMap);
    const singleAlign = isSingleMedia
      ? rowBlocks[0].align === 'start'
        ? 'justify-start'
        : rowBlocks[0].align === 'end'
        ? 'justify-end'
        : 'justify-center'
      : 'justify-center';

    return (
      <div
        key={`row-${rowBlocks[0].id}`}
        className={`flex flex-wrap items-start ${singleAlign} -mx-1.5 gap-y-2`}
      >
        {rowBlocks.map((block) => {
          const isMatched = Boolean(searchQuery && blockMatchesQuery(block, searchQuery));
          const isActiveMatch = Boolean(searchQuery && activeMatchBlockId === block.id);

          if (isResizableMediaBlock(block, attachmentMap)) {
            const attachment = resolveMediaAttachment(block, attachmentMap);
            if (!attachment) return null;
            const isImg = isImageMediaBlock(block, attachmentMap);
            const pct = Math.min(100, Math.max(15, block.width || 100));
            return (
              <div
                key={block.id}
                id={`preview-block-${block.id}`}
                style={{
                  width: `${pct}%`,
                  pageBreakInside: 'avoid',
                  breakInside: 'avoid',
                }}
                className={`px-1.5 box-border transition-all duration-200 ${
                  isActiveMatch
                    ? 'ring-2 ring-[#4A6D22] bg-[#EDF5E0] dark:bg-[#232F1A] rounded-2xl p-1.5 shadow-md'
                    : isMatched
                    ? 'bg-[#F5F8F0]/70 dark:bg-[#1E2618]/50 rounded-2xl p-1'
                    : ''
                }`}
              >
                <MediaFrame
                  attachment={attachment}
                  caption={block.caption}
                  onZoom={isImg ? setZoomed : undefined}
                  compact={compact}
                  fillContainer
                />
              </div>
            );
          }

          return (
            <div
              key={block.id}
              id={`preview-block-${block.id}`}
              style={{
                pageBreakInside: 'avoid',
                breakInside: 'avoid',
              }}
              className={`flex-1 min-w-[110px] sm:min-w-[150px] px-1.5 box-border transition-all duration-200 rounded-2xl ${
                isActiveMatch
                  ? 'ring-2 ring-[#4A6D22] bg-[#EDF5E0] dark:bg-[#232F1A] p-2 sm:p-3 shadow-md'
                  : isMatched
                  ? 'bg-[#F5F8F0]/70 dark:bg-[#1E2618]/50 p-1.5'
                  : ''
              }`}
            >
              {renderInnerContent(block)}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <>
      <div
        className="space-y-2.5"
        style={clampHeight ? { maxHeight: clampHeight, overflow: 'hidden', maskImage: 'linear-gradient(to bottom, black 70%, transparent)' } : undefined}
      >
        {grouped.map((entry) =>
          entry.kind === 'mediaRow' ? renderMediaRow(entry.blocks) : renderBlock(entry.block)
        )}
      </div>

      <ImageLightbox src={zoomed} onClose={() => setZoomed(null)} />
    </>
  );
};
