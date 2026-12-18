import { insertLineBreakInRichEditor, sanitizeInlineMarks } from './marks';

function setNativeInputValue(
  el: HTMLInputElement | HTMLTextAreaElement,
  nextValue: string,
  caretStart: number,
  caretEnd = caretStart
): void {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (setter) {
    setter.call(el, nextValue);
  } else {
    el.value = nextValue;
  }
  if (document.activeElement !== el) {
    el.focus({ preventScroll: true });
  }
  try {
    el.setSelectionRange(caretStart, caretEnd);
  } catch {
    /* ignore input types without selectionRange */
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

export type EditableTarget =
  | { kind: 'rich'; el: HTMLElement; range?: Range | null }
  | { kind: 'input'; el: HTMLInputElement | HTMLTextAreaElement; start?: number; end?: number };

export function insertTextIntoTarget(
  target: EditableTarget,
  rawText: string,
  latexText?: string
): boolean {
  if (target.kind === 'input') {
    const el = target.el;
    if (!el.isConnected || el.disabled || el.readOnly) return false;
    const isLatexMode = el.getAttribute('data-latex-input') === 'true';
    const rawInsert = isLatexMode && latexText ? latexText : rawText;
    const caretMarker = rawInsert.indexOf('|');
    const clean = caretMarker === -1 ? rawInsert : rawInsert.replace('|', '');

    const val = el.value || '';
    const start =
      document.activeElement === el
        ? el.selectionStart ?? val.length
        : target.start ?? el.selectionStart ?? val.length;
    const end =
      document.activeElement === el
        ? el.selectionEnd ?? start
        : target.end ?? el.selectionEnd ?? start;

    const next = val.slice(0, start) + clean + val.slice(end);
    const caret = start + (caretMarker === -1 ? clean.length : caretMarker);
    setNativeInputValue(el, next, caret, caret);
    return true;
  }

  const root = target.el;
  if (!root.isConnected) return false;
  if (document.activeElement !== root) {
    root.focus({ preventScroll: true });
  }

  const sel = window.getSelection();
  if (!sel) return false;

  let range: Range | null = null;
  if (sel.rangeCount > 0 && root.contains(sel.getRangeAt(0).startContainer)) {
    range = sel.getRangeAt(0);
  } else if (target.range && root.contains(target.range.startContainer)) {
    range = target.range.cloneRange();
    sel.removeAllRanges();
    sel.addRange(range);
  } else {
    range = document.createRange();
    range.selectNodeContents(root);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
  }

  if (!range.collapsed) {
    range.deleteContents();
  }

  const clean = rawText.replace('|', '');
  const textNode = document.createTextNode(clean);
  range.insertNode(textNode);

  const nextRange = document.createRange();
  nextRange.setStart(textNode, textNode.length);
  nextRange.collapse(true);
  sel.removeAllRanges();
  sel.addRange(nextRange);

  root.dispatchEvent(new Event('input', { bubbles: true }));
  document.dispatchEvent(new Event('selectionchange'));
  return true;
}

export function backspaceInTarget(target: EditableTarget): boolean {
  if (target.kind === 'input') {
    const el = target.el;
    if (!el.isConnected || el.disabled || el.readOnly) return false;
    const val = el.value || '';
    const start =
      document.activeElement === el
        ? el.selectionStart ?? val.length
        : target.start ?? el.selectionStart ?? val.length;
    const end =
      document.activeElement === el
        ? el.selectionEnd ?? start
        : target.end ?? el.selectionEnd ?? start;

    if (end > start) {
      const next = val.slice(0, start) + val.slice(end);
      setNativeInputValue(el, next, start, start);
      return true;
    }
    if (start <= 0) return true;
    // Handle surrogate pairs cleanly (e.g. emojis)
    const chars = Array.from(val.slice(0, start));
    chars.pop();
    const prefix = chars.join('');
    const next = prefix + val.slice(end);
    setNativeInputValue(el, next, prefix.length, prefix.length);
    return true;
  }

  const root = target.el;
  if (!root.isConnected) return false;
  if (document.activeElement !== root) {
    root.focus({ preventScroll: true });
  }

  const sel = window.getSelection();
  if (!sel) return false;

  if (sel.rangeCount === 0 || !root.contains(sel.getRangeAt(0).startContainer)) {
    if (target.range && root.contains(target.range.startContainer)) {
      sel.removeAllRanges();
      sel.addRange(target.range.cloneRange());
    } else {
      const fallback = document.createRange();
      fallback.selectNodeContents(root);
      fallback.collapse(false);
      sel.removeAllRanges();
      sel.addRange(fallback);
    }
  }

  const range = sel.getRangeAt(0);
  if (!range.collapsed) {
    range.deleteContents();
  } else {
    try {
      (sel as any).modify?.('extend', 'backward', 'character');
      if (sel.rangeCount > 0 && root.contains(sel.getRangeAt(0).startContainer)) {
        const ext = sel.getRangeAt(0);
        if (!ext.collapsed) {
          ext.deleteContents();
        }
      }
    } catch {
      /* ignore unsupported modify */
    }
  }

  root.dispatchEvent(new Event('input', { bubbles: true }));
  document.dispatchEvent(new Event('selectionchange'));
  return true;
}

export function newlineInTarget(target: EditableTarget): boolean {
  if (target.kind === 'input') {
    if (target.el instanceof HTMLTextAreaElement) {
      return insertTextIntoTarget(target, '\n');
    }
    return false;
  }

  const root = target.el;
  if (!root.isConnected) return false;
  if (document.activeElement !== root) {
    root.focus({ preventScroll: true });
  }

  const sel = window.getSelection();
  if (!sel) return false;

  if (sel.rangeCount === 0 || !root.contains(sel.getRangeAt(0).startContainer)) {
    if (target.range && root.contains(target.range.startContainer)) {
      sel.removeAllRanges();
      sel.addRange(target.range.cloneRange());
    } else {
      const fallback = document.createRange();
      fallback.selectNodeContents(root);
      fallback.collapse(false);
      sel.removeAllRanges();
      sel.addRange(fallback);
    }
  }

  insertLineBreakInRichEditor(root, false);
  sanitizeInlineMarks(root);

  root.dispatchEvent(new Event('input', { bubbles: true }));
  document.dispatchEvent(new Event('selectionchange'));
  return true;
}

const WORD_CHAR_RE = /[\u0600-\u06FF\u200Ca-zA-Z0-9'-]/;

function extractTrailingWord(text: string): string {
  let i = text.length;
  while (i > 0 && WORD_CHAR_RE.test(text[i - 1])) {
    i--;
  }
  return text.slice(i);
}

export function getWordContextPair(target: EditableTarget): { current: string; previous: string } {
  let beforeCaret = '';
  if (target.kind === 'input') {
    const el = target.el;
    if (!el.isConnected) return { current: '', previous: '' };
    const val = el.value || '';
    const pos =
      document.activeElement === el
        ? el.selectionStart ?? val.length
        : target.start ?? el.selectionStart ?? val.length;
    beforeCaret = val.slice(0, pos);
  } else {
    const root = target.el;
    if (!root.isConnected) return { current: '', previous: '' };
    const sel = window.getSelection();
    let range: Range | null = null;
    if (sel && sel.rangeCount > 0 && root.contains(sel.getRangeAt(0).startContainer)) {
      range = sel.getRangeAt(0);
    } else if (target.range && root.contains(target.range.startContainer)) {
      range = target.range;
    }
    if (!range) return { current: '', previous: '' };
    try {
      const preRange = document.createRange();
      preRange.selectNodeContents(root);
      preRange.setEnd(range.startContainer, range.startOffset);
      beforeCaret = preRange.toString().split(/\r?\n/).pop() || '';
    } catch {
      return { current: '', previous: '' };
    }
  }

  const current = extractTrailingWord(beforeCaret);
  const upToCurrent = beforeCaret.slice(0, beforeCaret.length - current.length).trimEnd();
  const previous = extractTrailingWord(upToCurrent);
  return { current, previous };
}

export function getCurrentWordBeforeCaret(target: EditableTarget): string {
  return getWordContextPair(target).current;
}

export function replaceWordBeforeCaret(
  target: EditableTarget,
  charCountToReplace: number,
  replacementText: string
): boolean {
  if (target.kind === 'input') {
    const el = target.el;
    if (!el.isConnected || el.disabled || el.readOnly) return false;
    const val = el.value || '';
    const end =
      document.activeElement === el
        ? el.selectionEnd ?? el.selectionStart ?? val.length
        : target.end ?? target.start ?? el.selectionStart ?? val.length;
    const start = Math.max(0, end - charCountToReplace);
    const next = val.slice(0, start) + replacementText + val.slice(end);
    const caret = start + replacementText.length;
    setNativeInputValue(el, next, caret, caret);
    return true;
  }

  const root = target.el;
  if (!root.isConnected) return false;
  if (document.activeElement !== root) {
    root.focus({ preventScroll: true });
  }
  const sel = window.getSelection();
  if (!sel) return false;

  if (sel.rangeCount === 0 || !root.contains(sel.getRangeAt(0).startContainer)) {
    if (target.range && root.contains(target.range.startContainer)) {
      sel.removeAllRanges();
      sel.addRange(target.range.cloneRange());
    } else {
      return false;
    }
  }

  let remaining = charCountToReplace;
  while (remaining > 0) {
    const curRange = sel.getRangeAt(0);
    if (curRange.startContainer.nodeType === Node.TEXT_NODE && curRange.startOffset > 0) {
      const node = curRange.startContainer as Text;
      const take = Math.min(remaining, curRange.startOffset);
      const delStart = curRange.startOffset - take;
      node.deleteData(delStart, take);
      const nextR = document.createRange();
      nextR.setStart(node, delStart);
      nextR.collapse(true);
      sel.removeAllRanges();
      sel.addRange(nextR);
      remaining -= take;
    } else {
      try {
        (sel as any).modify?.('extend', 'backward', 'character');
        if (sel.rangeCount > 0 && root.contains(sel.getRangeAt(0).startContainer)) {
          const ext = sel.getRangeAt(0);
          if (!ext.collapsed) {
            ext.deleteContents();
          } else {
            break;
          }
        } else {
          break;
        }
      } catch {
        break;
      }
      remaining--;
    }
  }

  return insertTextIntoTarget({ kind: 'rich', el: root, range: sel.rangeCount > 0 ? sel.getRangeAt(0) : null }, replacementText);
}

export function moveCaretInTarget(target: EditableTarget, delta: -1 | 1): boolean {
  if (target.kind === 'input') {
    const el = target.el;
    if (!el.isConnected) return false;
    if (document.activeElement !== el) el.focus({ preventScroll: true });
    const val = el.value || '';
    const pos = el.selectionStart ?? val.length;
    const next = Math.max(0, Math.min(val.length, pos + delta));
    try {
      el.setSelectionRange(next, next);
    } catch {
      /* ignore */
    }
    return true;
  }

  const root = target.el;
  if (!root.isConnected) return false;
  if (document.activeElement !== root) root.focus({ preventScroll: true });
  const sel = window.getSelection();
  if (!sel) return false;
  try {
    (sel as any).modify?.('move', delta < 0 ? 'backward' : 'forward', 'character');
    document.dispatchEvent(new Event('selectionchange'));
    return true;
  } catch {
    return false;
  }
}
