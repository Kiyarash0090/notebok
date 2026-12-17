import React, { useCallback, useEffect, useRef, useState } from 'react';
import { NoteAttachment, NoteBlock } from '../../types';
import { createBlock, isResizableMediaBlock, sanitizeInRowBlocks, unifyParagraphBlocks } from '../../lib/blocks';
import { editorHtmlToMarkdown } from '../../lib/richText';

export type DropTarget =
  | {
      kind: 'before-block';
      blockId: string;
      rect: { top: number; left: number; width: number };
    }
  | {
      kind: 'after-block';
      blockId: string;
      rect: { top: number; left: number; width: number };
    }
  | {
      kind: 'beside-media';
      blockId: string;
      side: 'right' | 'left';
      rect: { top: number; left: number; width: number; height: number };
    }
  | {
      kind: 'split-paragraph';
      blockId: string;
      beforeMd: string;
      afterMd: string;
      rect: { top: number; left: number; width: number };
    };

export interface ImageDragState {
  blockId: string;
  previewUrl: string;
  clientX: number;
  clientY: number;
  dropTarget: DropTarget | null;
}

interface UseImageDragDropOptions {
  blocksContainerRef: React.RefObject<HTMLDivElement | null>;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  blocksRef: React.RefObject<NoteBlock[]>;
  attachmentsRef: React.RefObject<NoteAttachment[]>;
  onApplyDrop: (nextBlocks: NoteBlock[], movedBlockId: string) => void;
}

function getCaretRangeFromPoint(x: number, y: number): Range | null {
  const doc = document as any;
  if (typeof doc.caretRangeFromPoint === 'function') {
    try {
      return doc.caretRangeFromPoint(x, y);
    } catch {
      return null;
    }
  }
  if (typeof doc.caretPositionFromPoint === 'function') {
    try {
      const pos = doc.caretPositionFromPoint(x, y);
      if (pos && pos.offsetNode) {
        const range = document.createRange();
        range.setStart(pos.offsetNode, pos.offset);
        range.collapse(true);
        return range;
      }
    } catch {
      return null;
    }
  }
  return null;
}

function computeLineSplitInParagraph(
  richRoot: HTMLElement,
  blockId: string,
  blockRect: DOMRect,
  clientX: number,
  clientY: number
): DropTarget | null {
  const range = getCaretRangeFromPoint(clientX, clientY);
  if (!range || !richRoot.contains(range.startContainer)) return null;

  // Avoid splitting inside a bullet/ordered list item; snap to list edge or block edge
  let cur: Node | null = range.startContainer;
  while (cur && cur !== richRoot) {
    if (cur.nodeType === Node.ELEMENT_NODE) {
      const tag = (cur as HTMLElement).tagName.toUpperCase();
      if (tag === 'UL' || tag === 'OL' || tag === 'LI') {
        const listEl = (cur as HTMLElement).closest('ul, ol') as HTMLElement | null;
        if (listEl) {
          const listRect = listEl.getBoundingClientRect();
          const splitBeforeList = clientY < listRect.top + listRect.height / 2;
          const r = document.createRange();
          r.selectNodeContents(richRoot);
          if (splitBeforeList) {
            r.setEndBefore(listEl);
          } else {
            r.setStartAfter(listEl);
          }
          const div = document.createElement('div');
          div.appendChild(r.cloneContents());
          const edgeMd = editorHtmlToMarkdown(div).trim();

          const fullDiv = document.createElement('div');
          const fullR = document.createRange();
          fullR.selectNodeContents(richRoot);
          if (splitBeforeList) {
            fullR.setStartBefore(listEl);
          } else {
            fullR.setEndAfter(listEl);
          }
          fullDiv.appendChild(fullR.cloneContents());
          const restMd = editorHtmlToMarkdown(fullDiv).trim();

          const beforeMd = splitBeforeList ? edgeMd : restMd;
          const afterMd = splitBeforeList ? restMd : edgeMd;
          if (!beforeMd) {
            return {
              kind: 'before-block',
              blockId,
              rect: { top: blockRect.top - 4, left: blockRect.left, width: blockRect.width },
            };
          }
          if (!afterMd) {
            return {
              kind: 'after-block',
              blockId,
              rect: { top: blockRect.bottom + 4, left: blockRect.left, width: blockRect.width },
            };
          }
          return {
            kind: 'split-paragraph',
            blockId,
            beforeMd,
            afterMd,
            rect: {
              top: splitBeforeList ? listRect.top - 2 : listRect.bottom + 2,
              left: blockRect.left,
              width: blockRect.width,
            },
          };
        }
      }
    }
    cur = cur.parentNode;
  }

  try {
    const beforeRange = document.createRange();
    beforeRange.selectNodeContents(richRoot);
    beforeRange.setEnd(range.startContainer, range.startOffset);
    const beforeDiv = document.createElement('div');
    beforeDiv.appendChild(beforeRange.cloneContents());
    const beforeMd = editorHtmlToMarkdown(beforeDiv);

    const afterRange = document.createRange();
    afterRange.selectNodeContents(richRoot);
    afterRange.setStart(range.endContainer, range.endOffset);
    const afterDiv = document.createElement('div');
    afterDiv.appendChild(afterRange.cloneContents());
    const afterMd = editorHtmlToMarkdown(afterDiv);

    if (!beforeMd.trim() && !afterMd.trim()) return null;

    // Determine visual line rect if available
    let lineRect = range.getBoundingClientRect();
    if (!lineRect || lineRect.height === 0) {
      const rects = range.getClientRects();
      if (rects.length > 0) lineRect = rects[0];
    }

    const prevNl = beforeMd.lastIndexOf('\n');
    const nextNl = afterMd.indexOf('\n');
    const upperHalf =
      lineRect && lineRect.height > 0 ? clientY < lineRect.top + lineRect.height / 2 : true;

    let splitBefore: string;
    let splitAfter: string;
    let indicatorTop: number;

    if (upperHalf) {
      splitBefore = prevNl === -1 ? '' : beforeMd.slice(0, prevNl);
      splitAfter = prevNl === -1 ? beforeMd + afterMd : beforeMd.slice(prevNl + 1) + afterMd;
      indicatorTop = lineRect && lineRect.height > 0 ? lineRect.top : clientY;
    } else {
      splitBefore = nextNl === -1 ? beforeMd + afterMd : beforeMd + afterMd.slice(0, nextNl);
      splitAfter = nextNl === -1 ? '' : afterMd.slice(nextNl + 1);
      indicatorTop = lineRect && lineRect.height > 0 ? lineRect.bottom : clientY;
    }

    const cleanBefore = splitBefore.replace(/[ \t]+$/g, '').replace(/\n+$/g, '');
    const cleanAfter = splitAfter.replace(/^[ \t]+/g, '').replace(/^\n+/g, '');

    if (!cleanBefore) {
      return {
        kind: 'before-block',
        blockId,
        rect: { top: blockRect.top - 4, left: blockRect.left, width: blockRect.width },
      };
    }
    if (!cleanAfter) {
      return {
        kind: 'after-block',
        blockId,
        rect: { top: blockRect.bottom + 4, left: blockRect.left, width: blockRect.width },
      };
    }

    return {
      kind: 'split-paragraph',
      blockId,
      beforeMd: cleanBefore,
      afterMd: cleanAfter,
      rect: { top: indicatorTop, left: blockRect.left, width: blockRect.width },
    };
  } catch {
    return null;
  }
}

function isRowMember(block: NoteBlock | undefined, attachmentMap: Map<string, NoteAttachment>): boolean {
  if (!block) return false;
  return isResizableMediaBlock(block, attachmentMap) || Boolean(block.inRow);
}

function getRowContiguousBounds(
  blocks: NoteBlock[],
  attachmentMap: Map<string, NoteAttachment>,
  index: number
): { start: number; end: number } {
  let start = index;
  while (start > 0 && !blocks[start].newRow && isRowMember(blocks[start - 1], attachmentMap)) {
    start -= 1;
  }
  let end = index;
  while (
    end < blocks.length - 1 &&
    !blocks[end + 1].newRow &&
    isRowMember(blocks[end + 1], attachmentMap)
  ) {
    end += 1;
  }
  return { start, end };
}

export function applyImageDrop(
  blocks: NoteBlock[],
  attachments: NoteAttachment[],
  draggedBlockId: string,
  target: DropTarget
): NoteBlock[] {
  const draggedOriginal = blocks.find((b) => b.id === draggedBlockId);
  if (!draggedOriginal) return blocks;

  const attachmentMap = new Map(attachments.map((a) => [a.id, a]));
  const remaining = blocks
    .filter((b) => b.id !== draggedBlockId)
    .map((b) => ({ ...b }));

  if (target.kind === 'beside-media') {
    const targetIdx = remaining.findIndex((b) => b.id === target.blockId);
    if (targetIdx === -1) return blocks;

    const targetBlock = remaining[targetIdx];
    const insertIdx = target.side === 'right' ? targetIdx : targetIdx + 1;

    const movedBlock: NoteBlock = { ...draggedOriginal, newRow: undefined };
    // Preserve row separation if inserting at the start of a newRow-marked row
    if (target.side === 'right' && targetBlock.newRow) {
      movedBlock.newRow = true;
      targetBlock.newRow = undefined;
    }

    remaining.splice(insertIdx, 0, movedBlock);

    // Smart width fitting so side-by-side media items sit cleanly on the same row
    const { start, end } = getRowContiguousBounds(remaining, attachmentMap, insertIdx);
    const rowItems = remaining.slice(start, end + 1);
    const rowMedia = rowItems.filter((b) => isResizableMediaBlock(b, attachmentMap));
    const hasSideText = rowItems.some((b) => !isResizableMediaBlock(b, attachmentMap));
    const rowBudget = hasSideText ? 76 : 100;
    const otherSum = rowMedia
      .filter((b) => b.id !== movedBlock.id)
      .reduce((acc, b) => acc + (b.width || 100), 0);
    const movedWidth = movedBlock.width || 100;

    if (otherSum + movedWidth > rowBudget) {
      const freeSpace = rowBudget - otherSum;
      if (freeSpace >= 25) {
        movedBlock.width = Math.min(50, Math.floor(freeSpace));
      } else {
        const count = rowMedia.length;
        const evenWidth =
          count === 2
            ? Math.floor((rowBudget - 4) / 2)
            : count === 3
            ? Math.floor((rowBudget - 4) / 3)
            : Math.max(20, Math.floor((rowBudget - 4) / Math.max(1, count)));
        for (const item of rowMedia) {
          if ((item.width || 100) > evenWidth) {
            item.width = evenWidth;
          }
        }
      }
    }

    return unifyParagraphBlocks(sanitizeInRowBlocks(remaining, attachments));
  }

  if (target.kind === 'split-paragraph') {
    const idx = remaining.findIndex((b) => b.id === target.blockId);
    if (idx === -1) return blocks;
    const movedBlock: NoteBlock = { ...draggedOriginal, newRow: undefined };
    const replacement: NoteBlock[] = [];
    if (target.beforeMd.trim()) {
      replacement.push(createBlock('paragraph', { text: target.beforeMd }));
    }
    replacement.push(movedBlock);
    if (target.afterMd.trim()) {
      replacement.push(createBlock('paragraph', { text: target.afterMd }));
    }
    remaining.splice(idx, 1, ...replacement);
    return unifyParagraphBlocks(sanitizeInRowBlocks(remaining, attachments));
  }

  const targetIdx = remaining.findIndex((b) => b.id === target.blockId);
  if (targetIdx === -1) return blocks;

  const insertIdx = target.kind === 'before-block' ? targetIdx : targetIdx + 1;
  const movedBlock: NoteBlock = { ...draggedOriginal, newRow: undefined };

  // If dropping immediately before or after another mediaRow member (not beside it),
  // force a row break so the dropped image lands on its own separate line.
  const prevNeighbor = insertIdx > 0 ? remaining[insertIdx - 1] : undefined;
  const nextNeighbor = insertIdx < remaining.length ? remaining[insertIdx] : undefined;

  if (isRowMember(prevNeighbor, attachmentMap)) {
    movedBlock.newRow = true;
  }
  if (nextNeighbor && isRowMember(nextNeighbor, attachmentMap)) {
    nextNeighbor.newRow = true;
  }

  remaining.splice(insertIdx, 0, movedBlock);
  return unifyParagraphBlocks(sanitizeInRowBlocks(remaining, attachments));
}

export function useImageDragDrop({
  blocksContainerRef,
  scrollContainerRef,
  blocksRef,
  attachmentsRef,
  onApplyDrop,
}: UseImageDragDropOptions) {
  const [dragState, setDragState] = useState<ImageDragState | null>(null);
  const activeDragRef = useRef<ImageDragState | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  const hitTestDropTarget = useCallback(
    (clientX: number, clientY: number, draggedBlockId: string): DropTarget | null => {
      const container = blocksContainerRef.current;
      if (!container) return null;

      // 1. Check if hovering over or beside another media block (image, audio, video, document)
      const mediaEls = Array.from(
        container.querySelectorAll<HTMLElement>('[data-media-block="true"], [data-media-image-block="true"]')
      );
      for (const el of mediaEls) {
        const bid = el.getAttribute('data-block-id');
        if (!bid || bid === draggedBlockId) continue;
        const rect = el.getBoundingClientRect();
        if (
          clientX >= rect.left - 8 &&
          clientX <= rect.right + 8 &&
          clientY >= rect.top - 4 &&
          clientY <= rect.bottom + 4
        ) {
          const relY = (clientY - rect.top) / Math.max(1, rect.height);
          const relX = (clientX - rect.left) / Math.max(1, rect.width);

          // If pointer is in top 18% or bottom 18%, place on a separate line above/below
          if (relY < 0.18) {
            const rowEl = el.closest('[data-media-row="true"]') as HTMLElement | null;
            const rowRect = rowEl ? rowEl.getBoundingClientRect() : rect;
            const rowBlocks = rowEl
              ? Array.from(rowEl.querySelectorAll<HTMLElement>('[data-block-id]'))
                  .map((n) => n.getAttribute('data-block-id'))
                  .filter((id): id is string => Boolean(id && id !== draggedBlockId))
              : [bid];
            const firstId = rowBlocks[0] || bid;
            return {
              kind: 'before-block',
              blockId: firstId,
              rect: { top: rowRect.top - 4, left: rowRect.left, width: rowRect.width },
            };
          }
          if (relY > 0.82) {
            const rowEl = el.closest('[data-media-row="true"]') as HTMLElement | null;
            const rowRect = rowEl ? rowEl.getBoundingClientRect() : rect;
            const rowBlocks = rowEl
              ? Array.from(rowEl.querySelectorAll<HTMLElement>('[data-block-id]'))
                  .map((n) => n.getAttribute('data-block-id'))
                  .filter((id): id is string => Boolean(id && id !== draggedBlockId))
              : [bid];
            const lastId = rowBlocks[rowBlocks.length - 1] || bid;
            return {
              kind: 'after-block',
              blockId: lastId,
              rect: { top: rowRect.bottom + 4, left: rowRect.left, width: rowRect.width },
            };
          }

          return {
            kind: 'beside-media',
            blockId: bid,
            side: relX >= 0.5 ? 'right' : 'left',
            rect: {
              top: rect.top,
              left: rect.left,
              width: rect.width,
              height: rect.height,
            },
          };
        }
      }

      // 2. Check all top-level blocks in container (including splitting multi-line paragraphs)
      const allBlockEls = Array.from(
        container.querySelectorAll<HTMLElement>('[data-block-id]')
      ).filter((el) => {
        const bid = el.getAttribute('data-block-id');
        return Boolean(bid && bid !== draggedBlockId);
      });

      if (allBlockEls.length === 0) return null;

      // Exact hit inside a block
      for (const el of allBlockEls) {
        const bid = el.getAttribute('data-block-id')!;
        const rect = el.getBoundingClientRect();
        if (clientY >= rect.top && clientY <= rect.bottom) {
          const block = blocksRef.current.find((b) => b.id === bid);
          if (block && block.type === 'paragraph' && block.text.trim() !== '') {
            const richRoot = el.querySelector<HTMLElement>('[data-rich-editor="true"]');
            if (richRoot) {
              const splitHit = computeLineSplitInParagraph(richRoot, bid, rect, clientX, clientY);
              if (splitHit) return splitHit;
            }
          }
          const isTop = clientY < rect.top + rect.height / 2;
          return {
            kind: isTop ? 'before-block' : 'after-block',
            blockId: bid,
            rect: {
              top: isTop ? rect.top - 4 : rect.bottom + 4,
              left: rect.left,
              width: rect.width,
            },
          };
        }
      }

      // Closest block vertically (for gaps between blocks or canvas bottom)
      let closestEl: HTMLElement | null = null;
      let closestDist = Infinity;
      let closestIsBefore = false;

      for (const el of allBlockEls) {
        const rect = el.getBoundingClientRect();
        const mid = rect.top + rect.height / 2;
        const dist = Math.abs(clientY - mid);
        if (dist < closestDist) {
          closestDist = dist;
          closestEl = el;
          closestIsBefore = clientY < mid;
        }
      }

      if (!closestEl) return null;
      const closestId = closestEl.getAttribute('data-block-id')!;
      const closestRect = closestEl.getBoundingClientRect();
      return {
        kind: closestIsBefore ? 'before-block' : 'after-block',
        blockId: closestId,
        rect: {
          top: closestIsBefore ? closestRect.top - 4 : closestRect.bottom + 4,
          left: closestRect.left,
          width: closestRect.width,
        },
      };
    },
    [blocksContainerRef, blocksRef]
  );

  const activateDrag = useCallback(
    (blockId: string, previewUrl: string, startX: number, startY: number, pointerId: number) => {
      cleanupRef.current?.();

      let lastX = startX;
      let lastY = startY;
      let rafId = 0;

      const updateTarget = (x: number, y: number) => {
        lastX = x;
        lastY = y;
        const dropTarget = hitTestDropTarget(x, y, blockId);
        const next: ImageDragState = {
          blockId,
          previewUrl,
          clientX: x,
          clientY: y,
          dropTarget,
        };
        activeDragRef.current = next;
        setDragState(next);
      };

      updateTarget(startX, startY);

      const autoScrollTick = () => {
        const scroller = scrollContainerRef.current;
        if (scroller && activeDragRef.current) {
          const rect = scroller.getBoundingClientRect();
          const edge = 68;
          let delta = 0;
          if (lastY < rect.top + edge) {
            delta = -Math.max(2, Math.round((rect.top + edge - lastY) / 5));
          } else if (lastY > rect.bottom - edge) {
            delta = Math.max(2, Math.round((lastY - (rect.bottom - edge)) / 5));
          }
          if (delta !== 0) {
            const prevTop = scroller.scrollTop;
            scroller.scrollTop += delta;
            if (scroller.scrollTop !== prevTop) {
              updateTarget(lastX, lastY);
            }
          }
        }
        rafId = requestAnimationFrame(autoScrollTick);
      };
      rafId = requestAnimationFrame(autoScrollTick);

      const onPointerMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        updateTarget(ev.clientX, ev.clientY);
      };

      const onTouchMovePrevent = (ev: TouchEvent) => {
        if (ev.cancelable) ev.preventDefault();
      };

      const finish = (apply: boolean) => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerCancel);
        window.removeEventListener('touchmove', onTouchMovePrevent);
        cleanupRef.current = null;

        const finalDrag = activeDragRef.current;
        activeDragRef.current = null;
        setDragState(null);

        if (apply && finalDrag?.dropTarget) {
          const nextBlocks = applyImageDrop(
            blocksRef.current,
            attachmentsRef.current,
            blockId,
            finalDrag.dropTarget
          );
          onApplyDrop(nextBlocks, blockId);
        }
      };

      const onPointerUp = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        finish(true);
      };

      const onPointerCancel = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        finish(false);
      };

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerCancel);
      window.addEventListener('touchmove', onTouchMovePrevent, { passive: false });

      cleanupRef.current = () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerCancel);
        window.removeEventListener('touchmove', onTouchMovePrevent);
      };
    },
    [attachmentsRef, blocksRef, hitTestDropTarget, onApplyDrop, scrollContainerRef]
  );

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
    };
  }, []);

  const startDragFromHandle = useCallback(
    (blockId: string, previewUrl: string, e: React.PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.stopPropagation();
      e.preventDefault();
      activateDrag(blockId, previewUrl, e.clientX, e.clientY, e.pointerId);
    },
    [activateDrag]
  );

  // Supports quick tap -> zoom, mouse drag -> reorder, touch swipe -> page scroll,
  // and touch long-press (220ms) -> finger drag reorder.
  const handleImagePointerDown = useCallback(
    (
      blockId: string,
      previewUrl: string,
      onTapZoom: () => void,
      e: React.PointerEvent
    ) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const startX = e.clientX;
      const startY = e.clientY;
      const pointerId = e.pointerId;
      const isTouch = e.pointerType !== 'mouse';

      let moved = false;
      let longPressFired = false;
      let timer: ReturnType<typeof setTimeout> | null = null;

      const teardownPreDrag = () => {
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
      };

      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
        if (isTouch) {
          if (dist > 9 && !longPressFired) {
            moved = true;
            teardownPreDrag();
          }
        } else {
          if (dist > 6) {
            moved = true;
            teardownPreDrag();
            activateDrag(blockId, previewUrl, ev.clientX, ev.clientY, pointerId);
          }
        }
      };

      const onUp = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        teardownPreDrag();
        if (!moved && !longPressFired) {
          onTapZoom();
        }
      };

      const onCancel = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        teardownPreDrag();
      };

      if (isTouch) {
        timer = setTimeout(() => {
          longPressFired = true;
          teardownPreDrag();
          try {
            navigator.vibrate?.(18);
          } catch {
            /* ignore */
          }
          activateDrag(blockId, previewUrl, startX, startY, pointerId);
        }, 220);
      }

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
    },
    [activateDrag]
  );

  return {
    dragState,
    startDragFromHandle,
    handleImagePointerDown,
  };
}
