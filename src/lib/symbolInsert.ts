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
  el.focus({ preventScroll: true });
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
  root.focus({ preventScroll: true });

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
  root.focus({ preventScroll: true });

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
  root.focus({ preventScroll: true });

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
  }

  const tailRange = document.createRange();
  tailRange.setStart(range.endContainer, range.endOffset);
  tailRange.setEnd(root, root.childNodes.length);
  const tailText = tailRange.toString().replace(/\u200B/g, '');
  const tailFrag = tailRange.cloneContents();
  const hasNonSentinelAfter =
    tailText.length > 0 ||
    Array.from(tailFrag.querySelectorAll('*')).some(
      (node) => !(node.tagName === 'BR' && node.getAttribute('data-sentinel') === 'true')
    );

  const br = document.createElement('br');
  range.insertNode(br);

  root.querySelectorAll('br[data-sentinel="true"]').forEach((s) => s.remove());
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

  root.dispatchEvent(new Event('input', { bubbles: true }));
  document.dispatchEvent(new Event('selectionchange'));
  return true;
}
