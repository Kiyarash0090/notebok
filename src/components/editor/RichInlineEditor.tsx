import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Trash2, X } from 'lucide-react';
import {
  editorHtmlToMarkdown,
  markdownToEditorHtml,
  renderLatexToChipHtml,
  RICH_MARK_CLASSES,
  tryAutoConvertDelimiter,
  tryAutoConvertListPrefix,
} from '../../lib/richText';
import { InlineText } from '../blocks/InlineText';
import { MathRenderer } from '../MathRenderer';

interface RichInlineEditorProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  className?: string;
  style?: React.CSSProperties;
  dir?: 'auto' | 'rtl' | 'ltr';
  singleLine?: boolean;
  renderMath?: boolean;
  dataBlockId?: string;
  dataCheckItem?: string;
  searchQuery?: string;
  onKeyDown?: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  onBeforeInput?: (e: React.FormEvent<HTMLDivElement>) => void;
  onFocus?: (e: React.FocusEvent<HTMLDivElement>) => void;
  onBlur?: (e: React.FocusEvent<HTMLDivElement>) => void;
  onMouseDown?: (e: React.MouseEvent<HTMLDivElement>) => void;
  onMouseEnter?: (e: React.MouseEvent<HTMLDivElement>) => void;
  editorRef?: React.Ref<HTMLDivElement | null>;
}

function stripLatexDelimiters(raw: string): { inner: string; isDisplay: boolean } {
  const trimmed = raw.trim();
  if (trimmed.startsWith('$$') && trimmed.endsWith('$$')) {
    return { inner: trimmed.slice(2, -2).trim(), isDisplay: true };
  }
  if (trimmed.startsWith('\\[') && trimmed.endsWith('\\]')) {
    return { inner: trimmed.slice(2, -2).trim(), isDisplay: true };
  }
  if (trimmed.startsWith('$') && trimmed.endsWith('$')) {
    return { inner: trimmed.slice(1, -1).trim(), isDisplay: false };
  }
  if (trimmed.startsWith('\\(') && trimmed.endsWith('\\)')) {
    return { inner: trimmed.slice(2, -2).trim(), isDisplay: false };
  }
  return { inner: trimmed, isDisplay: false };
}

export const RichInlineEditor: React.FC<RichInlineEditorProps> = ({
  value,
  onChange,
  placeholder = '',
  className = '',
  style,
  dir = 'auto',
  singleLine = false,
  renderMath = true,
  dataBlockId,
  dataCheckItem,
  searchQuery,
  onKeyDown,
  onBeforeInput,
  onFocus,
  onBlur,
  onMouseDown,
  onMouseEnter,
  editorRef,
}) => {
  const internalRef = useRef<HTMLDivElement | null>(null);
  const lastMarkdownRef = useRef<string | null>(null);
  const isComposingRef = useRef(false);
  const [isFocused, setIsFocused] = useState(false);

  // Inline LaTeX chip edit modal state
  const [editingMathChip, setEditingMathChip] = useState<{
    chipEl: HTMLElement;
    inner: string;
    isDisplay: boolean;
  } | null>(null);

  const setRefs = useCallback(
    (node: HTMLDivElement | null) => {
      internalRef.current = node;
      if (typeof editorRef === 'function') {
        editorRef(node);
      } else if (editorRef && 'current' in editorRef) {
        (editorRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
      }
    },
    [editorRef]
  );

  // Sync external value changes into contentEditable without disturbing live typing caret
  useEffect(() => {
    const el = internalRef.current;
    if (!el) return;
    if (lastMarkdownRef.current !== value) {
      const wasFocused = document.activeElement === el;
      el.innerHTML = markdownToEditorHtml(value || '', renderMath, renderMath && !singleLine);
      lastMarkdownRef.current = value;
      if (wasFocused) {
        const sel = window.getSelection();
        if (sel) {
          const range = document.createRange();
          range.selectNodeContents(el);
          range.collapse(false);
          sel.removeAllRanges();
          sel.addRange(range);
        }
      }
    }
  }, [value, renderMath, isFocused, searchQuery]);

  const emitChange = useCallback(
    (el: HTMLElement) => {
      let nextMd = editorHtmlToMarkdown(el);
      if (singleLine) {
        nextMd = nextMd.replace(/\n+/g, ' ');
      }

      // Clean stray trailing <br> if editor became completely empty (no marks or math)
      if (
        nextMd === '' &&
        !el.querySelector('mark, strong, em, del, u, code, ul, ol, [data-latex]') &&
        (el.textContent || '').replace(/\u200B/g, '') === ''
      ) {
        el.innerHTML = '';
      }

      if (nextMd !== lastMarkdownRef.current) {
        lastMarkdownRef.current = nextMd;
        onChange(nextMd);
      }
    },
    [onChange, singleLine]
  );

  const handleInput = useCallback(() => {
    const el = internalRef.current;
    if (!el || isComposingRef.current) return;

    if (renderMath) {
      if (!singleLine && tryAutoConvertListPrefix(el)) {
        emitChange(el);
        return;
      }
      tryAutoConvertDelimiter(el);
    }
    emitChange(el);
  }, [emitChange, renderMath, singleLine]);

  const findClosestLi = (node: Node | null, root: HTMLElement): HTMLElement | null => {
    let cur: Node | null = node;
    while (cur && cur !== root) {
      if (cur.nodeType === Node.ELEMENT_NODE && (cur as HTMLElement).tagName.toUpperCase() === 'LI') {
        return cur as HTMLElement;
      }
      cur = cur.parentNode;
    }
    return null;
  };

  const unwrapListItemToPlainLine = (li: HTMLElement, el: HTMLElement, sel: Selection) => {
    const parentList = li.parentElement;
    if (!parentList || !el.contains(parentList)) return;

    const listTag = parentList.tagName.toLowerCase() === 'ol' ? 'ol' : 'ul';
    const listClass = parentList.className;
    const origStart = parseInt(parentList.getAttribute('start') || '1', 10) || 1;
    const parentDir = parentList.getAttribute('data-dir');
    const validDir = parentDir === 'rtl' || parentDir === 'ltr' ? parentDir : null;
    const allLis = Array.from(parentList.children).filter(
      (c): c is HTMLElement => c.tagName.toUpperCase() === 'LI'
    );
    const idx = allLis.indexOf(li);
    if (idx === -1) return;

    const beforeLis = allLis.slice(0, idx);
    const afterLis = allLis.slice(idx + 1);

    const frag = document.createDocumentFragment();

    if (beforeLis.length > 0) {
      const prevList = document.createElement(listTag);
      prevList.dir = validDir || 'auto';
      if (validDir) prevList.setAttribute('data-dir', validDir);
      if (listTag === 'ol' && origStart > 1) {
        prevList.setAttribute('start', String(origStart));
      }
      prevList.className = listClass;
      beforeLis.forEach((item) => prevList.appendChild(item));
      frag.appendChild(prevList);
    } else if (
      parentList.previousSibling &&
      !(
        parentList.previousSibling.nodeType === Node.ELEMENT_NODE &&
        ['BR', 'UL', 'OL'].includes((parentList.previousSibling as HTMLElement).tagName.toUpperCase())
      )
    ) {
      frag.appendChild(document.createElement('br'));
    }

    const liChildren = Array.from(li.childNodes);
    while (
      liChildren.length > 0 &&
      liChildren[liChildren.length - 1].nodeType === Node.ELEMENT_NODE &&
      (liChildren[liChildren.length - 1] as HTMLElement).tagName.toUpperCase() === 'BR'
    ) {
      liChildren.pop();
    }

    const liHasMeaningful =
      (li.textContent || '').replace(/\u200B/g, '') !== '' || Boolean(li.querySelector('[data-latex]'));

    let focusTarget: Node;
    let focusOffset = 0;

    if (!liHasMeaningful || liChildren.length === 0) {
      const zwsp = document.createTextNode('\u200B');
      frag.appendChild(zwsp);
      focusTarget = zwsp;
      focusOffset = 1;
    } else {
      liChildren.forEach((child) => frag.appendChild(child));
      focusTarget = liChildren[0];
      focusOffset = 0;
    }

    if (afterLis.length > 0) {
      frag.appendChild(document.createElement('br'));
      const nextList = document.createElement(listTag);
      nextList.dir = validDir || 'auto';
      if (validDir) nextList.setAttribute('data-dir', validDir);
      if (listTag === 'ol') {
        const nextStart = origStart + idx + 1;
        if (nextStart > 1) {
          nextList.setAttribute('start', String(nextStart));
        }
      }
      nextList.className = listClass;
      afterLis.forEach((item) => nextList.appendChild(item));
      frag.appendChild(nextList);
    } else if (parentList.nextSibling) {
      const nextSib = parentList.nextSibling;
      const isNextSentinel =
        nextSib.nodeType === Node.ELEMENT_NODE &&
        (nextSib as HTMLElement).getAttribute('data-sentinel') === 'true';
      if (isNextSentinel) {
        if (!liHasMeaningful || liChildren.length === 0) {
          // Sentinel already exists right after parentList
        }
      } else {
        frag.appendChild(document.createElement('br'));
      }
    } else if (!liHasMeaningful || liChildren.length === 0) {
      el.querySelectorAll('br[data-sentinel="true"]').forEach((s) => s.remove());
      const sentinel = document.createElement('br');
      sentinel.setAttribute('data-sentinel', 'true');
      frag.appendChild(sentinel);
    }

    parentList.parentNode?.replaceChild(frag, parentList);

    const nextRange = document.createRange();
    if (focusTarget.nodeType === Node.TEXT_NODE) {
      nextRange.setStart(focusTarget, focusOffset);
    } else {
      nextRange.setStartBefore(focusTarget);
    }
    nextRange.collapse(true);
    sel.removeAllRanges();
    sel.addRange(nextRange);

    emitChange(el);
  };

  const findClosestDirDiv = (node: Node | null, root: HTMLElement): HTMLElement | null => {
    let cur: Node | null = node;
    while (cur && cur !== root) {
      if (cur.nodeType === Node.ELEMENT_NODE) {
        const el = cur as HTMLElement;
        const t = el.tagName.toUpperCase();
        const d = el.getAttribute('data-dir');
        if ((t === 'DIV' || t === 'P') && (d === 'rtl' || d === 'ltr')) {
          return el;
        }
      }
      cur = cur.parentNode;
    }
    return null;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;

    // Handle Backspace at start of <li> -> unwrap list item to plain line
    if (e.key === 'Backspace' && !e.ctrlKey && !e.metaKey && !e.altKey && !singleLine) {
      const el = internalRef.current;
      const sel = window.getSelection();
      if (el && sel && sel.isCollapsed && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        const li = findClosestLi(range.startContainer, el);
        if (li) {
          const beforeRange = document.createRange();
          beforeRange.setStart(li, 0);
          beforeRange.setEnd(range.startContainer, range.startOffset);
          const beforeText = beforeRange.toString().replace(/\u200B/g, '');
          const beforeFrag = beforeRange.cloneContents();
          const hasLatexBefore = Boolean(beforeFrag.querySelector('[data-latex]'));
          const hasBrBefore = Boolean(beforeFrag.querySelector('br'));
          if (beforeText === '' && !hasLatexBefore && !hasBrBefore) {
            e.preventDefault();
            unwrapListItemToPlainLine(li, el, sel);
            return;
          }
        }

        const dirDiv = findClosestDirDiv(range.startContainer, el);
        if (dirDiv) {
          const divEmpty =
            (dirDiv.textContent || '').replace(/\u200B/g, '') === '' &&
            !dirDiv.querySelector('[data-latex]');
          if (divEmpty) {
            e.preventDefault();
            const zwsp = document.createTextNode('\u200B');
            const frag = document.createDocumentFragment();
            const prevSib = dirDiv.previousSibling;
            const nextSib = dirDiv.nextSibling;
            const prevIsInline =
              prevSib &&
              !(
                prevSib.nodeType === Node.ELEMENT_NODE &&
                ['BR', 'UL', 'OL', 'DIV', 'P'].includes((prevSib as HTMLElement).tagName.toUpperCase())
              );
            if (prevIsInline) frag.appendChild(document.createElement('br'));
            frag.appendChild(zwsp);
            if (
              nextSib &&
              !(
                nextSib.nodeType === Node.ELEMENT_NODE &&
                ['BR', 'UL', 'OL', 'DIV', 'P'].includes((nextSib as HTMLElement).tagName.toUpperCase())
              )
            ) {
              frag.appendChild(document.createElement('br'));
            } else if (!nextSib) {
              const sentinel = document.createElement('br');
              sentinel.setAttribute('data-sentinel', 'true');
              frag.appendChild(sentinel);
            }
            dirDiv.parentNode?.replaceChild(frag, dirDiv);
            const r = document.createRange();
            r.setStart(zwsp, 1);
            r.collapse(true);
            sel.removeAllRanges();
            sel.addRange(r);
            emitChange(el);
            return;
          }
        }
      }
    }

    if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
      if (singleLine) {
        e.preventDefault();
        return;
      }

      e.preventDefault();
      const el = internalRef.current;
      const sel = window.getSelection();
      if (!el || !sel || sel.rangeCount === 0) return;

      const range = sel.getRangeAt(0);
      if (!range.collapsed) {
        range.deleteContents();
      }

      const activeLi = findClosestLi(range.startContainer, el);
      if (activeLi) {
        if (e.shiftKey) {
          const tailRange = document.createRange();
          tailRange.setStart(range.endContainer, range.endOffset);
          tailRange.setEnd(activeLi, activeLi.childNodes.length);
          const tailText = tailRange.toString().replace(/\u200B/g, '');
          const tailFrag = tailRange.cloneContents();
          const hasNonSentinelAfter =
            tailText.length > 0 ||
            Array.from(tailFrag.querySelectorAll('*')).some(
              (node) =>
                !(node.tagName === 'BR' && node.getAttribute('data-sentinel') === 'true')
            );

          const br = document.createElement('br');
          range.insertNode(br);

          activeLi.querySelectorAll('br[data-sentinel="true"]').forEach((s) => s.remove());

          if (!hasNonSentinelAfter) {
            const sentinel = document.createElement('br');
            sentinel.setAttribute('data-sentinel', 'true');
            br.parentNode?.insertBefore(sentinel, br.nextSibling);
          }

          const nextRange = document.createRange();
          nextRange.setStartAfter(br);
          nextRange.collapse(true);
          sel.removeAllRanges();
          sel.addRange(nextRange);

          emitChange(el);
          return;
        }

        const liIsEmpty =
          (activeLi.textContent || '').replace(/\u200B/g, '').trim() === '' &&
          !activeLi.querySelector('[data-latex]');
        if (liIsEmpty) {
          unwrapListItemToPlainLine(activeLi, el, sel);
          return;
        }

        // Split current <li> at caret into a new <li>
        const afterRange = document.createRange();
        afterRange.setStart(range.startContainer, range.startOffset);
        afterRange.setEnd(activeLi, activeLi.childNodes.length);
        const afterFrag = afterRange.extractContents();

        const parentListDir = activeLi.parentElement?.getAttribute('data-dir');
        const newLi = document.createElement('li');
        newLi.dir = parentListDir === 'rtl' || parentListDir === 'ltr' ? parentListDir : 'auto';
        newLi.className = RICH_MARK_CLASSES.listItem;
        newLi.appendChild(afterFrag);

        const newLiHasContent =
          (newLi.textContent || '').replace(/\u200B/g, '') !== '' || Boolean(newLi.querySelector('[data-latex]'));
        if (!newLiHasContent) {
          newLi.innerHTML = '';
          newLi.appendChild(document.createElement('br'));
        }

        const oldLiHasContent =
          (activeLi.textContent || '').replace(/\u200B/g, '') !== '' || Boolean(activeLi.querySelector('[data-latex]'));
        if (!oldLiHasContent) {
          activeLi.innerHTML = '';
          activeLi.appendChild(document.createElement('br'));
        }

        activeLi.parentNode?.insertBefore(newLi, activeLi.nextSibling);

        const nextRange = document.createRange();
        nextRange.setStart(newLi, 0);
        nextRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(nextRange);

        emitChange(el);
        return;
      }

      const activeDirDiv = findClosestDirDiv(range.startContainer, el);
      if (activeDirDiv) {
        const lineDir = activeDirDiv.getAttribute('data-dir') as 'rtl' | 'ltr';
        const afterRange = document.createRange();
        afterRange.setStart(range.startContainer, range.startOffset);
        afterRange.setEnd(activeDirDiv, activeDirDiv.childNodes.length);
        const afterFrag = afterRange.extractContents();

        const newDiv = document.createElement('div');
        newDiv.setAttribute('data-dir', lineDir);
        newDiv.dir = lineDir;
        newDiv.className = lineDir === 'ltr' ? 'text-left' : 'text-right';
        newDiv.appendChild(afterFrag);

        const newHasContent =
          (newDiv.textContent || '').replace(/\u200B/g, '') !== '' ||
          Boolean(newDiv.querySelector('[data-latex]'));
        if (!newHasContent) {
          newDiv.innerHTML = '';
          newDiv.appendChild(document.createElement('br'));
        }

        const oldHasContent =
          (activeDirDiv.textContent || '').replace(/\u200B/g, '') !== '' ||
          Boolean(activeDirDiv.querySelector('[data-latex]'));
        if (!oldHasContent) {
          activeDirDiv.innerHTML = '';
          activeDirDiv.appendChild(document.createElement('br'));
        }

        activeDirDiv.parentNode?.insertBefore(newDiv, activeDirDiv.nextSibling);

        const nextRange = document.createRange();
        nextRange.setStart(newDiv, 0);
        nextRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(nextRange);

        emitChange(el);
        return;
      }

      // Check if caret is at the very end of the editor (ignoring sentinel <br>)
      const tailRange = document.createRange();
      tailRange.setStart(range.endContainer, range.endOffset);
      tailRange.setEnd(el, el.childNodes.length);
      const tailText = tailRange.toString().replace(/\u200B/g, '');
      const tailFrag = tailRange.cloneContents();
      const hasNonSentinelAfter =
        tailText.length > 0 ||
        Array.from(tailFrag.querySelectorAll('*')).some(
          (node) =>
            !(node.tagName === 'BR' && node.getAttribute('data-sentinel') === 'true')
        );

      const br = document.createElement('br');
      range.insertNode(br);

      // Remove existing sentinel if any
      el.querySelectorAll('br[data-sentinel="true"]').forEach((s) => s.remove());

      if (!hasNonSentinelAfter) {
        const sentinel = document.createElement('br');
        sentinel.setAttribute('data-sentinel', 'true');
        br.parentNode?.insertBefore(sentinel, br.nextSibling);
      }

      const nextRange = document.createRange();
      nextRange.setStartAfter(br);
      nextRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(nextRange);

      emitChange(el);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    // Allow image paste events to bubble if parent handles files
    if (e.clipboardData?.files?.length && !e.clipboardData.getData('text/plain')) {
      return;
    }

    const plain = e.clipboardData?.getData('text/plain');
    if (plain === undefined || plain === null) return;

    e.preventDefault();
    const el = internalRef.current;
    const sel = window.getSelection();
    if (!el || !sel || sel.rangeCount === 0) return;

    const cleanText = singleLine ? plain.replace(/\r?\n+/g, ' ') : plain.replace(/\r\n/g, '\n');
    const html = markdownToEditorHtml(cleanText, renderMath, renderMath && !singleLine);

    const range = sel.getRangeAt(0);
    range.deleteContents();

    const temp = document.createElement('div');
    temp.innerHTML = html;
    // Strip trailing sentinel from pasted snippet
    temp.querySelectorAll('br[data-sentinel="true"]').forEach((s) => s.remove());

    const frag = document.createDocumentFragment();
    let lastNode: Node | null = null;
    while (temp.firstChild) {
      lastNode = temp.firstChild;
      frag.appendChild(lastNode);
    }
    range.insertNode(frag);

    if (lastNode) {
      const nextRange = document.createRange();
      nextRange.setStartAfter(lastNode);
      nextRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(nextRange);
    }

    emitChange(el);
  };

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    const chip = target?.closest?.('[data-latex]') as HTMLElement | null;
    if (chip && internalRef.current?.contains(chip)) {
      e.preventDefault();
      e.stopPropagation();
      const raw = chip.getAttribute('data-latex') || '';
      const { inner, isDisplay } = stripLatexDelimiters(raw);
      setEditingMathChip({ chipEl: chip, inner, isDisplay });
    }
  };

  const handleSaveMathChip = () => {
    if (!editingMathChip || !internalRef.current) return;
    const { chipEl, inner, isDisplay } = editingMathChip;
    const trimmed = inner.trim();

    if (!trimmed) {
      chipEl.remove();
    } else {
      const raw = isDisplay ? `$$${trimmed}$$` : `$${trimmed}$`;
      const temp = document.createElement('span');
      temp.innerHTML = renderLatexToChipHtml(raw, isDisplay);
      const newChip = temp.firstChild;
      if (newChip && chipEl.parentNode) {
        chipEl.parentNode.replaceChild(newChip, chipEl);
      }
    }

    setEditingMathChip(null);
    emitChange(internalRef.current);
    internalRef.current.focus();
  };

  const handleDeleteMathChip = () => {
    if (!editingMathChip || !internalRef.current) return;
    editingMathChip.chipEl.remove();
    setEditingMathChip(null);
    emitChange(internalRef.current);
    internalRef.current.focus();
  };

  const showSearchHighlighted = Boolean(searchQuery && searchQuery.trim() && !isFocused && value.trim());

  return (
    <>
      {showSearchHighlighted ? (
        <div
          dir={dir}
          onClick={() => {
            setIsFocused(true);
            requestAnimationFrame(() => {
              internalRef.current?.focus();
            });
          }}
          className={`w-full cursor-text whitespace-pre-wrap break-words ${className}`}
          style={style}
        >
          <InlineText text={value} highlightQuery={searchQuery} renderMath={renderMath} />
        </div>
      ) : (
        <div
          ref={setRefs}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline={!singleLine}
          dir={dir}
          data-rich-editor="true"
          data-block-id={dataBlockId}
          data-check-item={dataCheckItem}
          data-placeholder={placeholder}
          onInput={handleInput}
          onCompositionStart={() => {
            isComposingRef.current = true;
          }}
          onCompositionEnd={() => {
            isComposingRef.current = false;
            handleInput();
          }}
          onKeyDown={handleKeyDown}
          onBeforeInput={onBeforeInput}
          onPaste={handlePaste}
          onClick={handleClick}
          onMouseDown={onMouseDown}
          onMouseEnter={onMouseEnter}
          onFocus={(e) => {
            setIsFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            if (internalRef.current) {
              emitChange(internalRef.current);
            }
            onBlur?.(e);
          }}
          className={`w-full bg-transparent outline-none whitespace-pre-wrap break-words ${className}`}
          style={style}
        />
      )}

      {/* Compact Modal for editing an inline LaTeX math formula chip */}
      {editingMathChip && (
        <div
          className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setEditingMathChip(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#FAF9F5] dark:bg-[#1C1C17] border border-[#E1E4D5] dark:border-[#43493E] shadow-2xl p-4 space-y-3"
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#1A1C16] dark:text-[#E2E3DC]">
                ویرایش فرمول ریاضی
              </span>
              <button
                type="button"
                onClick={() => setEditingMathChip(null)}
                className="p-1 rounded-lg text-[#8F9285] hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              data-latex-input="true"
              dir="ltr"
              autoFocus
              value={editingMathChip.inner}
              onChange={(e) =>
                setEditingMathChip((prev) => (prev ? { ...prev, inner: e.target.value } : null))
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSaveMathChip();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  setEditingMathChip(null);
                }
              }}
              placeholder="x^2 + y^2 = r^2"
              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#12140E] border border-[#E1E4D5] dark:border-[#43493E] focus:border-[#4A6D22] dark:focus:border-[#D0E8B2] font-mono text-xs text-[#1A1C16] dark:text-[#E2E3DC] outline-none"
            />

            {editingMathChip.inner.trim() && (
              <div
                className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-[#E1E4D5]/70 dark:border-[#43493E]/70 text-center overflow-x-auto"
                dir="ltr"
              >
                <MathRenderer
                  text={
                    editingMathChip.isDisplay
                      ? `$$${editingMathChip.inner}$$`
                      : `$${editingMathChip.inner}$`
                  }
                  inline={!editingMathChip.isDisplay}
                />
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={handleDeleteMathChip}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-[#A64D3B] hover:bg-[#A64D3B]/10 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                حذف فرمول
              </button>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditingMathChip(null)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold text-[#5E6258] dark:text-[#8F9285] hover:bg-black/5 dark:hover:bg-white/10"
                >
                  انصراف
                </button>
                <button
                  type="button"
                  onClick={handleSaveMathChip}
                  className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#4A6D22] hover:bg-[#3d5a1c] text-white text-xs font-bold"
                >
                  <Check className="w-3.5 h-3.5" />
                  تایید
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
